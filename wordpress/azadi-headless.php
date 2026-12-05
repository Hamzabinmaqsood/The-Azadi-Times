<?php
/**
 * Plugin Name: Azadi Times Headless Bridge
 * Description: Connects WordPress to the new Next.js front end — instant cache refresh on publish, public author data, newsletter, reader accounts & Premium membership, comments, and redirecting the old theme to the new site.
 * Version:     1.4.0
 * Author:      The Azadi Times
 * Requires PHP: 7.4
 *
 * INSTALL: WP Admin → Plugins → Add New → Upload Plugin → choose azadi-headless.zip → Install → Activate.
 * Then open Settings → Azadi Headless. Secrets are generated automatically on activation.
 * (Optional) Any setting can also be forced in wp-config.php with the AZADI_* constants of the same name.
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

final class Azadi_Headless {

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'admin_menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'register_settings' ) );
		add_filter( 'plugin_action_links_' . plugin_basename( __FILE__ ), function ( $links ) {
			array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=azadi-headless' ) ) . '">Settings</a>' );
			return $links;
		} );
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
		add_action( 'rest_api_init', array( __CLASS__, 'fields' ) );

		// Instant cache refresh on the front end
		add_action( 'transition_post_status', array( __CLASS__, 'on_status' ), 10, 3 );
		add_action( 'post_updated', array( __CLASS__, 'on_update' ), 10, 3 );
		add_action( 'before_delete_post', array( __CLASS__, 'on_delete' ) );
		add_action( 'created_term', array( __CLASS__, 'on_term' ), 10, 3 );
		add_action( 'edited_term', array( __CLASS__, 'on_term' ), 10, 3 );
		add_action( 'delete_term', array( __CLASS__, 'on_term' ), 10, 3 );
		add_action( 'transition_comment_status', array( __CLASS__, 'on_comment_status' ), 10, 3 );
		add_action( 'comment_post', array( __CLASS__, 'on_comment_post' ), 10, 2 );

		// Send visitors of the old theme to the new front end (after go-live)
		add_action( 'template_redirect', array( __CLASS__, 'redirect_frontend' ), 0 );

		// Honour ?_fields= even when another plugin (e.g. AIOSEO) adds heavy fields after core filtered them
		add_filter( 'rest_post_dispatch', array( __CLASS__, 'refilter_fields' ), PHP_INT_MAX, 3 );
	}

	public static function refilter_fields( $response, $server, $request ) {
		if ( function_exists( 'rest_filter_response_fields' ) && $request instanceof WP_REST_Request && $request->get_param( '_fields' ) ) {
			return rest_filter_response_fields( $response, $server, $request );
		}
		return $response;
	}

	/* ------------------------------------------------------------ settings */

	const OPT = 'azadi_headless';

	/** Setting value: wp-config constant (AZADI_FRONTEND_URL …) wins, else the Settings page value. */
	public static function cfg( $key ) {
		$const = 'AZADI_' . strtoupper( $key );
		if ( defined( $const ) ) {
			return constant( $const );
		}
		$o = get_option( self::OPT, array() );
		return isset( $o[ $key ] ) ? $o[ $key ] : '';
	}

	public static function activate() {
		$o = get_option( self::OPT, array() );
		$o = wp_parse_args(
			$o,
			array(
				'frontend_url'      => '',
				'headless_secret'   => wp_generate_password( 48, false, false ),
				'revalidate_secret' => wp_generate_password( 48, false, false ),
				'redirect_frontend' => 0,
				'mailpoet_list_id'  => 0,
			)
		);
		update_option( self::OPT, $o, false );
	}

	public static function admin_menu() {
		add_options_page( 'Azadi Headless', 'Azadi Headless', 'manage_options', 'azadi-headless', array( __CLASS__, 'settings_page' ) );
	}

	public static function register_settings() {
		register_setting(
			'azadi_headless',
			self::OPT,
			array(
				'type'              => 'array',
				'sanitize_callback' => function ( $in ) {
					$old = get_option( self::OPT, array() );
					return array(
						'frontend_url'      => esc_url_raw( untrailingslashit( trim( isset( $in['frontend_url'] ) ? $in['frontend_url'] : '' ) ) ),
						'headless_secret'   => ! empty( $in['headless_secret'] ) ? sanitize_text_field( $in['headless_secret'] ) : ( isset( $old['headless_secret'] ) ? $old['headless_secret'] : '' ),
						'revalidate_secret' => ! empty( $in['revalidate_secret'] ) ? sanitize_text_field( $in['revalidate_secret'] ) : ( isset( $old['revalidate_secret'] ) ? $old['revalidate_secret'] : '' ),
						'redirect_frontend' => empty( $in['redirect_frontend'] ) ? 0 : 1,
						'mailpoet_list_id'  => isset( $in['mailpoet_list_id'] ) ? absint( $in['mailpoet_list_id'] ) : 0,
					);
				},
			)
		);
	}

	public static function settings_page() {
		$o     = wp_parse_args( get_option( self::OPT, array() ), array( 'frontend_url' => '', 'headless_secret' => '', 'revalidate_secret' => '', 'redirect_frontend' => 0, 'mailpoet_list_id' => 0 ) );
		$field = function ( $key, $label, $help, $type = 'text' ) use ( $o ) {
			$locked = defined( 'AZADI_' . strtoupper( $key ) );
			printf(
				'<tr><th scope="row"><label for="%1$s">%2$s</label></th><td><input type="%5$s" class="regular-text code" id="%1$s" name="%6$s[%1$s]" value="%3$s" %7$s /><p class="description">%4$s%8$s</p></td></tr>',
				esc_attr( $key ),
				esc_html( $label ),
				esc_attr( $o[ $key ] ),
				wp_kses_post( $help ),
				esc_attr( $type ),
				esc_attr( self::OPT ),
				$locked ? 'disabled' : '',
				$locked ? ' <strong>(set in wp-config.php)</strong>' : ''
			);
		};
		echo '<div class="wrap"><h1>Azadi Times — Headless front end</h1>';
		echo '<p>Copy the two secrets below into the Hostinger Node.js app\'s environment variables (<code>HEADLESS_SECRET</code> and <code>REVALIDATE_SECRET</code>).</p>';
		echo '<form method="post" action="options.php">';
		settings_fields( 'azadi_headless' );
		echo '<table class="form-table" role="presentation">';
		$field( 'frontend_url', 'Front-end URL', 'The new site, e.g. <code>https://new.azaditimes.com</code> (staging) — later <code>https://azaditimes.com</code>.', 'url' );
		$field( 'headless_secret', 'HEADLESS_SECRET', 'Used by the new site for newsletter, accounts and comments.' );
		$field( 'revalidate_secret', 'REVALIDATE_SECRET', 'Lets WordPress tell the new site to refresh the moment you publish.' );
		$field( 'mailpoet_list_id', 'MailPoet list ID', 'Newsletter list for sign-ups. 0 = your first MailPoet list.', 'number' );
		$locked = defined( 'AZADI_REDIRECT_FRONTEND' );
		printf(
			'<tr><th scope="row">Send old-theme visitors to the new site</th><td><label><input type="checkbox" name="%s[redirect_frontend]" value="1" %s %s /> Turn on <strong>only after go-live</strong> (when WordPress has moved to cms.azaditimes.com).</label></td></tr>',
			esc_attr( self::OPT ),
			checked( ! empty( $o['redirect_frontend'] ), true, false ),
			$locked ? 'disabled' : ''
		);
		echo '</table>';
		submit_button();
		echo '</form>';
		$ok = self::cfg( 'frontend_url' ) && strlen( (string) self::cfg( 'headless_secret' ) ) >= 24;
		echo '<h2>Status</h2><p>' . ( $ok ? '✅ Connected settings look complete.' : '⚠️ Enter the front-end URL and save.' ) . '</p>';
		echo '<p>Rank Math headless support: ' . ( self::rank_math_headless_on() ? '✅ on' : '⚠️ off — turn on in <em>Rank Math SEO → General Settings → Others → Headless CMS Support</em> (switch Rank Math to Advanced Mode if you do not see it).' ) . '</p>';
		echo '</div>';
	}

	private static function rank_math_headless_on() {
		$g = get_option( 'rank-math-options-general', array() );
		return isset( $g['headless_support'] ) && 'on' === $g['headless_support'];
	}

	/* ------------------------------------------------------------ helpers */

	private static function frontend() {
		$u = (string) self::cfg( 'frontend_url' );
		return $u ? untrailingslashit( $u ) : '';
	}

	public static function authorized( WP_REST_Request $req ) {
		$secret = (string) self::cfg( 'headless_secret' );
		$given  = (string) $req->get_header( 'x-azadi-secret' );
		return '' !== $secret && strlen( $secret ) >= 24 && hash_equals( $secret, $given );
	}

	public static function public_user( WP_User $u ) {
		return array_merge(
			array(
				'id'     => (int) $u->ID,
				'name'   => $u->display_name,
				'email'  => $u->user_email,
				'avatar' => get_user_meta( $u->ID, 'azadi_avatar', true ) ?: get_avatar_url( $u->ID, array( 'size' => 96 ) ),
			),
			Azadi_Members::plan_of( $u->ID )
		);
	}

	public static function mailpoet_subscribe( $email, $name = '' ) {
		return self::mailpoet_add( $email, $name );
	}

	/* ------------------------------------------------------------ REST fields */

	public static function fields() {
		register_rest_field(
			'post',
			'azadi',
			array(
				'get_callback' => function ( $post ) {
					$author_id = (int) $post['author'];
					$user      = get_userdata( $author_id );
					$primary   = (int) get_post_meta( $post['id'], 'rank_math_primary_category', true );
					$words     = str_word_count( wp_strip_all_tags( get_post_field( 'post_content', $post['id'] ) ) );
					return array(
						'author'           => $user ? array(
							'id'     => $author_id,
							'name'   => $user->display_name,
							'slug'   => $user->user_nicename,
							'avatar' => get_avatar_url( $author_id, array( 'size' => 96 ) ),
							'bio'    => wp_strip_all_tags( get_the_author_meta( 'description', $author_id ) ),
						) : null,
						'primary_category' => $primary ?: null,
						'reading_time'     => max( 1, (int) round( $words / 220 ) ),
						'premium'          => Azadi_Members::is_premium_post( $post['id'] ),
					);
				},
				'schema'       => array( 'type' => 'object', 'context' => array( 'view' ) ),
			)
		);
	}

	/* ------------------------------------------------------------ REST routes */

	public static function routes() {
		$ns = 'azadi/v1';

		// Public: author profile (only for people who have published posts — never exposes emails)
		register_rest_route(
			$ns,
			'/author/(?P<slug>[a-z0-9_\-\.%]+)',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => function ( WP_REST_Request $req ) {
					$user = get_user_by( 'slug', sanitize_title( $req['slug'] ) );
					if ( ! $user || ! count_user_posts( $user->ID, 'post', true ) ) {
						return new WP_Error( 'not_found', 'Author not found', array( 'status' => 404 ) );
					}
					return array(
						'id'     => (int) $user->ID,
						'name'   => $user->display_name,
						'slug'   => $user->user_nicename,
						'avatar' => get_avatar_url( $user->ID, array( 'size' => 192 ) ),
						'bio'    => wp_strip_all_tags( get_the_author_meta( 'description', $user->ID ) ),
					);
				},
			)
		);

		$secure = function ( $cb ) {
			return array(
				'methods'             => 'POST',
				'permission_callback' => array( __CLASS__, 'authorized' ),
				'callback'            => $cb,
			);
		};

		register_rest_route( $ns, '/subscribe', $secure( array( __CLASS__, 'subscribe' ) ) );
		register_rest_route( $ns, '/register', $secure( array( __CLASS__, 'register' ) ) );
		register_rest_route( $ns, '/login', $secure( array( __CLASS__, 'login' ) ) );
		register_rest_route( $ns, '/comment', $secure( array( __CLASS__, 'comment' ) ) );
	}

	/** Newsletter: MailPoet (double opt-in handled by MailPoet settings). */
	public static function subscribe( WP_REST_Request $req ) {
		$email = sanitize_email( $req['email'] );
		if ( ! is_email( $email ) ) {
			return new WP_Error( 'invalid_email', 'Please enter a valid email address.', array( 'status' => 400 ) );
		}
		$res = self::mailpoet_add( $email, (string) $req['name'] );
		if ( is_wp_error( $res ) ) {
			return $res;
		}
		return array( 'ok' => true, 'message' => 'You’re in! Please check your inbox to confirm your subscription.' );
	}

	private static function mailpoet_add( $email, $name = '' ) {
		if ( ! class_exists( '\MailPoet\API\API' ) ) {
			return new WP_Error( 'no_mailpoet', 'Newsletter is temporarily unavailable.', array( 'status' => 501 ) );
		}
		try {
			$api   = \MailPoet\API\API::MP( 'v1' );
			$list  = (int) self::cfg( 'mailpoet_list_id' );
			if ( ! $list ) {
				$lists = $api->getLists();
				$list  = isset( $lists[0]['id'] ) ? (int) $lists[0]['id'] : 0;
			}
			try {
				$sub = $api->getSubscriber( $email );
			} catch ( \Exception $e ) {
				$sub = null;
			}
			if ( $sub ) {
				if ( $list ) {
					$api->subscribeToList( $sub['id'], $list );
				}
				return true;
			}
			$api->addSubscriber( array( 'email' => $email, 'first_name' => $name ), $list ? array( $list ) : array() );
			return true;
		} catch ( \Exception $e ) {
			if ( false !== stripos( $e->getMessage(), 'exists' ) ) {
				return true;
			}
			return new WP_Error( 'mailpoet_error', 'We could not sign you up right now.', array( 'status' => 400 ) );
		}
	}

	/** Reader accounts are created with the safest role ("subscriber"). */
	public static function register( WP_REST_Request $req ) {
		$email = sanitize_email( $req['email'] );
		$name  = sanitize_text_field( $req['name'] );
		$pass  = (string) $req['password'];
		if ( ! is_email( $email ) || strlen( $pass ) < 8 || strlen( $name ) < 2 ) {
			return new WP_Error( 'invalid', 'Please check your details.', array( 'status' => 400 ) );
		}
		if ( email_exists( $email ) ) {
			return new WP_Error( 'exists', 'An account with this email already exists. Please sign in.', array( 'status' => 409 ) );
		}
		$base  = sanitize_user( current( explode( '@', $email ) ), true );
		$login = $base ?: 'reader';
		$i     = 1;
		while ( username_exists( $login ) ) {
			$login = $base . ++$i;
		}
		$id = wp_insert_user(
			array(
				'user_login'   => $login,
				'user_email'   => $email,
				'user_pass'    => $pass,
				'display_name' => $name,
				'first_name'   => current( explode( ' ', $name ) ),
				'role'         => 'subscriber',
			)
		);
		if ( is_wp_error( $id ) ) {
			return new WP_Error( 'failed', 'Could not create your account.', array( 'status' => 400 ) );
		}
		update_user_meta( $id, 'azadi_signup_source', 'frontend' );
		if ( ! empty( $req['newsletter'] ) ) {
			self::mailpoet_add( $email, $name );
		}
		wp_new_user_notification( $id, null, 'admin' );
		return array( 'ok' => true, 'user' => self::public_user( get_userdata( $id ) ) );
	}

	public static function login( WP_REST_Request $req ) {
		$login = (string) $req['login'];
		if ( is_email( $login ) ) {
			$u     = get_user_by( 'email', $login );
			$login = $u ? $u->user_login : $login;
		}
		$user = wp_authenticate( $login, (string) $req['password'] );
		if ( is_wp_error( $user ) ) {
			return new WP_Error( 'invalid_login', 'Incorrect email or password.', array( 'status' => 401 ) );
		}
		return array( 'ok' => true, 'user' => self::public_user( $user ) );
	}

	/** Comments go through WordPress' normal checks (moderation, flood, spam/Akismet). */
	public static function comment( WP_REST_Request $req ) {
		$post_id = (int) $req['post'];
		$post    = get_post( $post_id );
		if ( ! $post || 'publish' !== $post->post_status || ! comments_open( $post ) ) {
			return new WP_Error( 'closed', 'Comments are closed on this story.', array( 'status' => 400 ) );
		}
		$user_id = (int) $req['user_id'];
		$data    = array(
			'comment_post_ID'      => $post_id,
			'comment_content'      => wp_kses_post( (string) $req['content'] ),
			'comment_parent'       => (int) $req['parent'],
			'comment_author'       => sanitize_text_field( $req['name'] ),
			'comment_author_email' => sanitize_email( $req['email'] ),
			'comment_author_url'   => '',
			'comment_author_IP'    => preg_replace( '/[^0-9a-fA-F:., ]/', '', (string) $req['ip'] ),
			'comment_agent'        => substr( sanitize_text_field( $req['ua'] ), 0, 254 ),
			'comment_type'         => 'comment',
			'user_id'              => $user_id && get_userdata( $user_id ) ? $user_id : 0,
		);
		$id = wp_new_comment( wp_slash( $data ), true );
		if ( is_wp_error( $id ) ) {
			return new WP_Error( 'rejected', wp_strip_all_tags( $id->get_error_message() ), array( 'status' => 400 ) );
		}
		$c = get_comment( $id );
		return array( 'ok' => true, 'status' => '1' === (string) $c->comment_approved ? 'approved' : 'pending' );
	}

	/* ------------------------------------------------------------ revalidation webhook */

	private static function ping( array $payload ) {
		$front  = self::frontend();
		$secret = (string) self::cfg( 'revalidate_secret' );
		if ( ! $front || ! $secret ) {
			return;
		}
		$payload['secret'] = $secret;
		$payload['site']   = home_url(); // lets one front end serve several installs (e.g. /urdu)
		wp_remote_post(
			$front . '/api/revalidate/',
			array(
				'blocking' => false,
				'timeout'  => 3,
				'headers'  => array( 'Content-Type' => 'application/json' ),
				'body'     => wp_json_encode( $payload ),
			)
		);
	}

	private static function post_payload( $post ) {
		$path = wp_parse_url( get_permalink( $post ), PHP_URL_PATH );
		return array(
			'type' => 'page' === $post->post_type ? 'page' : 'post',
			'id'   => (int) $post->ID,
			'slug' => $post->post_name,
			'path' => $path ? $path : '/',
		);
	}

	public static function on_status( $new, $old, $post ) {
		if ( wp_is_post_revision( $post ) || wp_is_post_autosave( $post ) || ! in_array( $post->post_type, array( 'post', 'page' ), true ) ) {
			return;
		}
		if ( 'publish' === $new || 'publish' === $old ) {
			self::ping( self::post_payload( $post ) );
		}
	}

	public static function on_update( $id, $after, $before ) {
		// slug changed on a live post → also refresh the old URL
		if ( 'publish' === $after->post_status && $after->post_name !== $before->post_name ) {
			self::ping( array( 'type' => 'post', 'slug' => $before->post_name ) );
		}
	}

	public static function on_delete( $id ) {
		$post = get_post( $id );
		if ( $post && 'publish' === $post->post_status ) {
			self::ping( self::post_payload( $post ) );
		}
	}

	public static function on_term( $term_id, $tt_id = 0, $taxonomy = '' ) {
		if ( in_array( $taxonomy, array( 'category', 'post_tag' ), true ) ) {
			self::ping( array( 'type' => 'term', 'id' => (int) $term_id ) );
		}
	}

	public static function on_comment_status( $new, $old, $comment ) {
		self::ping( array( 'type' => 'comment', 'id' => (int) $comment->comment_post_ID ) );
	}

	public static function on_comment_post( $id, $approved ) {
		if ( 1 === (int) $approved ) {
			$c = get_comment( $id );
			self::ping( array( 'type' => 'comment', 'id' => (int) $c->comment_post_ID ) );
		}
	}

	/* ------------------------------------------------------------ old theme → new site */

	public static function redirect_frontend() {
		if ( ! self::cfg( 'redirect_frontend' ) ) {
			return;
		}
		$front = self::frontend();
		if ( ! $front || is_admin() || is_preview() || is_feed() || is_robots() || wp_doing_ajax() || wp_doing_cron() ) {
			return;
		}
		if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
			return;
		}
		if ( ! empty( $_SERVER['HTTP_X_AZADI_PROBE'] ) ) {
			return; // the front end asking "how would you redirect this?"
		}
		$uri = isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '/';
		if ( preg_match( '#^/(wp-login\.php|wp-admin|wp-json|wp-content|wp-includes|xmlrpc\.php)|sitemap|\.xml$|\.xsl$#i', $uri ) ) {
			return;
		}
		$host = wp_parse_url( $front, PHP_URL_HOST );
		if ( isset( $_SERVER['HTTP_HOST'] ) && $_SERVER['HTTP_HOST'] === $host ) {
			return; // never loop
		}
		wp_redirect( $front . $uri, 301, 'Azadi Headless' );
		exit;
	}
}

/**
 * Reader membership: free accounts and Azadi Premium.
 *  - Premium is stored on the user (Users → Edit user → "Azadi membership"), set by hand after a JazzCash /
 *    Easypaisa / bank payment, or automatically by a payment provider through the webhook.
 *  - Posts ticked "Premium (members only)" show only a teaser in the public REST API and feeds; the front end
 *    unlocks the full text for Premium members (and free accounts get a few Premium reads per month).
 */
final class Azadi_Members {

	const OPT = 'azadi_members';

	public static function init() {
		add_action( 'admin_menu', array( __CLASS__, 'admin_menu' ) );
		add_action( 'admin_init', array( __CLASS__, 'register_settings' ) );
		add_action( 'rest_api_init', array( __CLASS__, 'routes' ) );
		add_action( 'init', array( __CLASS__, 'register_meta' ) );
		add_action( 'init', array( __CLASS__, 'register_payment_type' ) );
		add_action( 'admin_menu', array( __CLASS__, 'payments_menu' ) );
		add_action( 'admin_post_azadi_payment', array( __CLASS__, 'payment_action' ) );
		add_action( 'add_meta_boxes', array( __CLASS__, 'meta_box' ) );
		add_action( 'save_post_post', array( __CLASS__, 'save_meta_box' ), 10, 2 );
		add_filter( 'rest_prepare_post', array( __CLASS__, 'protect_rest' ), 20, 3 );
		add_filter( 'the_content_feed', array( __CLASS__, 'protect_feed' ), 99 );
		add_filter( 'the_excerpt_rss', array( __CLASS__, 'protect_feed' ), 99 );
		// user profile (admin)
		add_action( 'show_user_profile', array( __CLASS__, 'profile_fields' ) );
		add_action( 'edit_user_profile', array( __CLASS__, 'profile_fields' ) );
		add_action( 'personal_options_update', array( __CLASS__, 'save_profile' ) );
		add_action( 'edit_user_profile_update', array( __CLASS__, 'save_profile' ) );
		add_filter( 'manage_users_columns', function ( $c ) {
			$c['azadi_plan'] = 'Membership';
			return $c;
		} );
		add_filter( 'manage_users_custom_column', function ( $out, $col, $uid ) {
			if ( 'azadi_plan' !== $col ) {
				return $out;
			}
			$p = self::plan_of( $uid );
			return 'premium' === $p['plan'] ? '<strong style="color:#b0151f">Premium</strong> · until ' . esc_html( gmdate( 'j M Y', $p['plan_expires'] ) ) : 'Free';
		}, 10, 3 );
	}

	public static function cfg( $key ) {
		$d = self::defaults();
		$o = wp_parse_args( get_option( self::OPT, array() ), $d );
		return isset( $o[ $key ] ) ? $o[ $key ] : '';
	}

	private static function defaults() {
		return array(
			'enabled'              => 1,
			'price_monthly'        => 'Rs 299',
			'price_yearly'         => 'Rs 2,499',
			'price_monthly_intl'   => '$2.99',
			'price_yearly_intl'    => '$24.99',
			'checkout_monthly_url' => '',
			'checkout_yearly_url'  => '',
			'payment_instructions' => "JazzCash / Easypaisa: 03XX-XXXXXXX (Account title: The Azadi Times)\nBank transfer: Bank name — Account title — IBAN PK00XXXX0000000000000000",
			'whatsapp'             => '',
			'free_premium_reads'   => 3,
			'webhook_secret'       => '',
		);
	}

	public static function activate() {
		$o = get_option( self::OPT, array() );
		if ( empty( $o['webhook_secret'] ) ) {
			$o['webhook_secret'] = wp_generate_password( 40, false, false );
		}
		update_option( self::OPT, wp_parse_args( $o, self::defaults() ), false );
	}

	/* ------------------------------------------------------------ plan */

	/** @return array{plan:string,plan_expires:int} */
	public static function plan_of( $user_id ) {
		$exp = (int) get_user_meta( $user_id, 'azadi_plan_expires', true );
		$is  = 'premium' === get_user_meta( $user_id, 'azadi_plan', true ) && $exp > time();
		return array( 'plan' => $is ? 'premium' : 'free', 'plan_expires' => $is ? $exp : 0 );
	}

	public static function set_premium( $user_id, $expires ) {
		update_user_meta( $user_id, 'azadi_plan', 'premium' );
		update_user_meta( $user_id, 'azadi_plan_expires', (int) $expires );
	}

	public static function is_premium_post( $post_id ) {
		return (bool) get_post_meta( $post_id, '_azadi_premium', true );
	}

	/* ------------------------------------------------------------ premium posts */

	public static function register_meta() {
		register_post_meta( 'post', '_azadi_premium', array( 'type' => 'boolean', 'single' => true, 'show_in_rest' => false, 'auth_callback' => function () {
			return current_user_can( 'edit_posts' );
		} ) );
	}

	public static function meta_box() {
		add_meta_box( 'azadi_premium', 'Azadi Premium', function ( $post ) {
			wp_nonce_field( 'azadi_premium', 'azadi_premium_nonce' );
			printf(
				'<label><input type="checkbox" name="azadi_premium" value="1" %s /> <strong>Premium (members only)</strong></label><p class="description">Readers see the first paragraphs; Premium members read everything. Use for exclusives, investigations and in-depth analysis.</p>',
				checked( self::is_premium_post( $post->ID ), true, false )
			);
		}, 'post', 'side', 'high' );
	}

	public static function save_meta_box( $post_id, $post ) {
		if ( ! isset( $_POST['azadi_premium_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['azadi_premium_nonce'] ) ), 'azadi_premium' ) ) {
			return;
		}
		if ( defined( 'DOING_AUTOSAVE' ) && DOING_AUTOSAVE || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		if ( ! empty( $_POST['azadi_premium'] ) ) {
			update_post_meta( $post_id, '_azadi_premium', 1 );
		} else {
			delete_post_meta( $post_id, '_azadi_premium' );
		}
	}

	/** First paragraphs of a post (what non-members see). */
	public static function teaser( $html, $paras = 3 ) {
		if ( preg_match_all( '#<p[\s>].*?</p>#is', $html, $m ) && count( $m[0] ) ) {
			return implode( "\n", array_slice( $m[0], 0, $paras ) );
		}
		return wp_trim_words( wp_strip_all_tags( $html ), 80 );
	}

	public static function protect_rest( $response, $post, $request ) {
		if ( ! self::is_premium_post( $post->ID ) || Azadi_Headless::authorized( $request ) ) {
			return $response;
		}
		if ( current_user_can( 'edit_post', $post->ID ) ) {
			return $response; // editors in the block editor
		}
		$data = $response->get_data();
		if ( isset( $data['content']['rendered'] ) ) {
			$data['content']['rendered']  = self::teaser( $data['content']['rendered'] );
			$data['content']['protected'] = true;
			$data['content']['premium']   = true;
		}
		$response->set_data( $data );
		return $response;
	}

	public static function protect_feed( $content ) {
		$post = get_post();
		return $post && self::is_premium_post( $post->ID ) ? self::teaser( $content, 2 ) : $content;
	}

	/* ------------------------------------------------------------ REST */

	public static function routes() {
		$ns     = 'azadi/v1';
		$secure = function ( $cb ) {
			return array(
				'methods'             => 'POST',
				'permission_callback' => array( 'Azadi_Headless', 'authorized' ),
				'callback'            => $cb,
			);
		};
		register_rest_route( $ns, '/membership', array(
			'methods'             => 'GET',
			'permission_callback' => '__return_true',
			'callback'            => array( __CLASS__, 'public_settings' ),
		) );
		register_rest_route( $ns, '/me', $secure( array( __CLASS__, 'me' ) ) );
		register_rest_route( $ns, '/premium-content', $secure( array( __CLASS__, 'premium_content' ) ) );
		register_rest_route( $ns, '/save', $secure( array( __CLASS__, 'save' ) ) );
		register_rest_route( $ns, '/google-login', $secure( array( __CLASS__, 'google_login' ) ) );
		register_rest_route( $ns, '/social-login', $secure( array( __CLASS__, 'social_login' ) ) );
		register_rest_route( $ns, '/payment-submit', $secure( array( __CLASS__, 'payment_submit' ) ) );
		register_rest_route( $ns, '/membership-webhook', array(
			'methods'             => 'POST',
			'permission_callback' => function ( WP_REST_Request $req ) {
				$secret = (string) self::cfg( 'webhook_secret' );
				return strlen( $secret ) >= 24 && hash_equals( $secret, (string) $req->get_header( 'x-azadi-webhook' ) );
			},
			'callback'            => array( __CLASS__, 'webhook' ),
		) );
	}

	public static function public_settings() {
		$keys = array( 'enabled', 'price_monthly', 'price_yearly', 'price_monthly_intl', 'price_yearly_intl', 'checkout_monthly_url', 'checkout_yearly_url', 'payment_instructions', 'whatsapp', 'free_premium_reads' );
		$out  = array();
		foreach ( $keys as $k ) {
			$out[ $k ] = self::cfg( $k );
		}
		$out['enabled']            = (bool) $out['enabled'];
		$out['free_premium_reads'] = (int) $out['free_premium_reads'];
		return $out;
	}

	private static function reads_key() {
		return 'azadi_premium_reads_' . gmdate( 'Ym' );
	}

	private static function reads_left( $user_id ) {
		$used = (array) get_user_meta( $user_id, self::reads_key(), true );
		return max( 0, (int) self::cfg( 'free_premium_reads' ) - count( array_filter( $used ) ) );
	}

	private static function user_or_error( WP_REST_Request $req ) {
		$u = get_userdata( (int) $req['user_id'] );
		return $u ? $u : new WP_Error( 'no_user', 'Account not found', array( 'status' => 404 ) );
	}

	public static function me( WP_REST_Request $req ) {
		$u = self::user_or_error( $req );
		if ( is_wp_error( $u ) ) {
			return $u;
		}
		$saved = get_user_meta( $u->ID, 'azadi_saved', true );
		return array(
			'user'       => Azadi_Headless::public_user( $u ),
			'saved'      => is_array( $saved ) ? array_values( $saved ) : array(),
			'reads_left' => self::reads_left( $u->ID ),
			'since'      => strtotime( $u->user_registered ),
			'payments'   => self::payments_of( $u->ID ),
		);
	}

	/** Full text of a Premium post for a signed-in reader (members always; free accounts use a monthly allowance). */
	public static function premium_content( WP_REST_Request $req ) {
		$post = get_post( (int) $req['post_id'] );
		if ( ! $post || 'publish' !== $post->post_status || 'post' !== $post->post_type ) {
			return new WP_Error( 'not_found', 'Not found', array( 'status' => 404 ) );
		}
		$uid  = (int) $req['user_id'];
		$plan = $uid ? self::plan_of( $uid ) : array( 'plan' => 'anon' );
		$ok   = ! self::is_premium_post( $post->ID ) || 'premium' === $plan['plan'];
		$left = $uid ? self::reads_left( $uid ) : 0;
		if ( ! $ok && $uid ) {
			$used = (array) get_user_meta( $uid, self::reads_key(), true );
			if ( in_array( $post->ID, $used, true ) ) {
				$ok = true; // already unlocked this month
			} elseif ( $left > 0 && ! empty( $req['use_allowance'] ) ) {
				$used[] = $post->ID;
				update_user_meta( $uid, self::reads_key(), array_values( array_unique( array_filter( $used ) ) ) );
				$ok   = true;
				$left = $left - 1;
			}
		}
		if ( ! $ok ) {
			return array( 'locked' => true, 'plan' => $plan['plan'], 'reads_left' => $left );
		}
		$GLOBALS['post'] = $post; // phpcs:ignore
		setup_postdata( $post );
		$html = apply_filters( 'the_content', $post->post_content );
		wp_reset_postdata();
		return array( 'locked' => false, 'plan' => $plan['plan'], 'reads_left' => $left, 'html' => $html );
	}

	/** Saved stories (from both editions) — stored as small snapshots so the list loads without extra requests. */
	public static function save( WP_REST_Request $req ) {
		$u = self::user_or_error( $req );
		if ( is_wp_error( $u ) ) {
			return $u;
		}
		$saved = get_user_meta( $u->ID, 'azadi_saved', true );
		$saved = is_array( $saved ) ? $saved : array();
		$path  = '/' . ltrim( (string) wp_parse_url( esc_url_raw( (string) $req['path'] ), PHP_URL_PATH ), '/' );
		$saved = array_values( array_filter( $saved, function ( $s ) use ( $path ) {
			return isset( $s['path'] ) && $s['path'] !== $path;
		} ) );
		if ( 'remove' !== $req['action'] && '/' !== $path ) {
			array_unshift( $saved, array(
				'path'  => $path,
				'title' => sanitize_text_field( (string) $req['title'] ),
				'image' => esc_url_raw( (string) $req['image'] ),
				'at'    => time(),
			) );
			$saved = array_slice( $saved, 0, 300 );
		}
		update_user_meta( $u->ID, 'azadi_saved', $saved );
		return array( 'ok' => true, 'saved' => $saved );
	}

	/** Sign in with Google: the front end has already verified Google's ID token. */
	public static function google_login( WP_REST_Request $req ) {
		$req->set_param( 'provider', 'google' );
		return self::social_login( $req );
	}

	/** Sign in with Google or Facebook — the front end has already verified the identity with the provider. */
	public static function social_login( WP_REST_Request $req ) {
		$provider = in_array( $req['provider'], array( 'google', 'facebook' ), true ) ? $req['provider'] : 'google';
		$email    = sanitize_email( (string) $req['email'] );
		$sub      = sanitize_text_field( (string) $req['sub'] );
		if ( ! is_email( $email ) || '' === $sub ) {
			return new WP_Error( 'invalid', 'Invalid account', array( 'status' => 400 ) );
		}
		$users = get_users( array( 'meta_key' => 'azadi_' . $provider . '_sub', 'meta_value' => $sub, 'number' => 1 ) );
		$u     = $users ? $users[0] : get_user_by( 'email', $email );
		$new   = false;
		if ( ! $u ) {
			$name  = sanitize_text_field( (string) $req['name'] ) ?: current( explode( '@', $email ) );
			$base  = sanitize_user( current( explode( '@', $email ) ), true ) ?: 'reader';
			$login = $base;
			$i     = 1;
			while ( username_exists( $login ) ) {
				$login = $base . ++$i;
			}
			$id = wp_insert_user( array(
				'user_login'   => $login,
				'user_email'   => $email,
				'user_pass'    => wp_generate_password( 32 ),
				'display_name' => $name,
				'first_name'   => current( explode( ' ', $name ) ),
				'role'         => 'subscriber',
			) );
			if ( is_wp_error( $id ) ) {
				return new WP_Error( 'failed', 'Could not create your account.', array( 'status' => 400 ) );
			}
			update_user_meta( $id, 'azadi_signup_source', $provider );
			if ( ! empty( $req['newsletter'] ) ) {
				Azadi_Headless::mailpoet_subscribe( $email, $name );
			}
			$u   = get_userdata( $id );
			$new = true;
		}
		update_user_meta( $u->ID, 'azadi_' . $provider . '_sub', $sub );
		if ( ! empty( $req['picture'] ) ) {
			update_user_meta( $u->ID, 'azadi_avatar', esc_url_raw( (string) $req['picture'] ) );
		}
		return array( 'ok' => true, 'new' => $new, 'user' => Azadi_Headless::public_user( $u ) );
	}

	/**
	 * Payment provider / automation webhook. Header X-Azadi-Webhook: <secret>.
	 * Body: {"email":"reader@example.com","plan":"premium","days":30}  or  {"email":…,"plan":"free"} to cancel.
	 */
	public static function webhook( WP_REST_Request $req ) {
		$u = get_user_by( 'email', sanitize_email( (string) $req['email'] ) );
		if ( ! $u ) {
			return new WP_Error( 'no_user', 'No account with this email', array( 'status' => 404 ) );
		}
		if ( 'free' === $req['plan'] ) {
			delete_user_meta( $u->ID, 'azadi_plan' );
			delete_user_meta( $u->ID, 'azadi_plan_expires' );
		} else {
			$cur  = self::plan_of( $u->ID );
			$from = max( time(), (int) $cur['plan_expires'] );
			$days = max( 1, min( 800, (int) ( $req['days'] ? $req['days'] : 30 ) ) );
			self::set_premium( $u->ID, $from + $days * DAY_IN_SECONDS );
		}
		return array( 'ok' => true, 'membership' => self::plan_of( $u->ID ) );
	}


	/* ------------------------------------------------------------ manual payments (JazzCash / Easypaisa / bank) */

	const PAY = 'azadi_payment';

	public static function register_payment_type() {
		register_post_type( self::PAY, array(
			'label'           => 'Payments',
			'public'          => false,
			'show_ui'         => false,
			'supports'        => array( 'title' ),
			'capability_type' => 'post',
		) );
	}

	/** Reader submitted a payment screenshot (image sent by the front end as base64). */
	public static function payment_submit( WP_REST_Request $req ) {
		$u = self::user_or_error( $req );
		if ( is_wp_error( $u ) ) {
			return $u;
		}
		$plan   = 'yearly' === $req['plan'] ? 'yearly' : 'monthly';
		$method = sanitize_key( (string) $req['method'] );
		$txn    = substr( preg_replace( '/[^A-Za-z0-9\-_.\/ ]/', '', (string) $req['txn'] ), 0, 60 );
		$amount = sanitize_text_field( (string) $req['amount'] );
		if ( strlen( trim( $txn ) ) < 4 ) {
			return new WP_Error( 'txn', 'Please enter the transaction ID from your receipt.', array( 'status' => 400 ) );
		}
		$dupe = get_posts( array( 'post_type' => self::PAY, 'post_status' => 'any', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'txn', 'meta_value' => $txn ) );
		if ( $dupe ) {
			return new WP_Error( 'dupe', 'This transaction ID has already been submitted.', array( 'status' => 409 ) );
		}
		$pending = get_posts( array( 'post_type' => self::PAY, 'post_status' => 'pending', 'numberposts' => 5, 'fields' => 'ids', 'meta_key' => 'user_id', 'meta_value' => $u->ID ) );
		if ( count( $pending ) >= 3 ) {
			return new WP_Error( 'many', 'You already have payments waiting for review. We will confirm them shortly.', array( 'status' => 429 ) );
		}
		$bin = base64_decode( (string) $req['image'], true );
		if ( ! $bin || strlen( $bin ) > 6 * MB_IN_BYTES ) {
			return new WP_Error( 'image', 'Please attach a screenshot (max 6 MB).', array( 'status' => 400 ) );
		}
		$info = @getimagesizefromstring( $bin ); // phpcs:ignore
		$ext  = $info ? array( 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp' )[ $info['mime'] ] ?? '' : '';
		if ( ! $ext ) {
			return new WP_Error( 'image', 'The screenshot must be a JPG, PNG or WebP image.', array( 'status' => 400 ) );
		}
		$up = wp_upload_bits( 'azadi-payment-' . wp_generate_password( 24, false, false ) . '.' . $ext, null, $bin );
		if ( ! empty( $up['error'] ) ) {
			return new WP_Error( 'upload', 'Could not save the screenshot. Please try again.', array( 'status' => 500 ) );
		}
		$labels = array( 'jazzcash' => 'JazzCash', 'easypaisa' => 'Easypaisa', 'bank' => 'Bank transfer', 'raast' => 'Raast', 'remittance' => 'From abroad' );
		$id = wp_insert_post( array(
			'post_type'   => self::PAY,
			'post_status' => 'pending',
			'post_title'  => sprintf( '%s — %s %s (%s)', $u->display_name, $amount, $plan, isset( $labels[ $method ] ) ? $labels[ $method ] : $method ),
		) );
		foreach ( array( 'user_id' => $u->ID, 'plan' => $plan, 'method' => $method, 'txn' => $txn, 'amount' => $amount, 'image' => $up['url'], 'region' => sanitize_key( (string) $req['region'] ), 'note' => sanitize_textarea_field( substr( (string) $req['note'], 0, 500 ) ) ) as $k => $v ) {
			update_post_meta( $id, $k, $v );
		}
		wp_mail(
			get_option( 'admin_email' ),
			'New Azadi Premium payment to review',
			sprintf( "%s (%s) sent %s for %s via %s.\nTransaction ID: %s\n\nReview: %s", $u->display_name, $u->user_email, $amount, $plan, $method, $txn, admin_url( 'admin.php?page=azadi-payments' ) )
		);
		return array( 'ok' => true, 'id' => $id, 'payments' => self::payments_of( $u->ID ) );
	}

	private static function payments_of( $user_id ) {
		$out = array();
		foreach ( get_posts( array( 'post_type' => self::PAY, 'post_status' => array( 'pending', 'publish', 'trash' ), 'numberposts' => 5, 'meta_key' => 'user_id', 'meta_value' => $user_id ) ) as $p ) {
			$out[] = array(
				'status' => 'publish' === $p->post_status ? 'approved' : ( 'pending' === $p->post_status ? 'pending' : 'rejected' ),
				'plan'   => get_post_meta( $p->ID, 'plan', true ),
				'amount' => get_post_meta( $p->ID, 'amount', true ),
				'at'     => strtotime( $p->post_date_gmt ),
			);
		}
		return $out;
	}

	public static function payments_menu() {
		$n = count( get_posts( array( 'post_type' => self::PAY, 'post_status' => 'pending', 'numberposts' => 99, 'fields' => 'ids' ) ) );
		add_menu_page( 'Premium payments', 'Payments' . ( $n ? ' <span class="awaiting-mod">' . $n . '</span>' : '' ), 'edit_users', 'azadi-payments', array( __CLASS__, 'payments_page' ), 'dashicons-money-alt', 71 );
	}

	public static function payment_action() {
		if ( ! current_user_can( 'edit_users' ) ) {
			wp_die( 'Not allowed' );
		}
		$id = isset( $_GET['id'] ) ? absint( $_GET['id'] ) : 0;
		check_admin_referer( 'azadi_pay_' . $id );
		$p = get_post( $id );
		if ( ! $p || self::PAY !== $p->post_type ) {
			wp_die( 'Not found' );
		}
		$uid  = (int) get_post_meta( $id, 'user_id', true );
		$user = get_userdata( $uid );
		$do   = isset( $_GET['do'] ) ? sanitize_key( $_GET['do'] ) : '';
		if ( 'approve' === $do && 'pending' === $p->post_status && $user ) {
			$days = 'yearly' === get_post_meta( $id, 'plan', true ) ? 365 : 30;
			$cur  = self::plan_of( $uid );
			self::set_premium( $uid, max( time(), (int) $cur['plan_expires'] ) + $days * DAY_IN_SECONDS );
			wp_update_post( array( 'ID' => $id, 'post_status' => 'publish' ) );
			update_post_meta( $id, 'reviewed_by', get_current_user_id() );
			$front = (string) Azadi_Headless::cfg( 'frontend_url' );
			wp_mail( $user->user_email, 'Your Azadi Premium membership is active ★', sprintf( "Assalam o Alaikum %s,\n\nThank you! Your payment is confirmed and Azadi Premium is now active until %s.\n\nEnjoy an ad-free site, every Premium story and the weekly Kashmir Brief.\n%s\n\n— The Azadi Times", $user->display_name, gmdate( 'j F Y', self::plan_of( $uid )['plan_expires'] ), $front ? $front . '/account/' : home_url() ) );
		} elseif ( 'reject' === $do && 'pending' === $p->post_status ) {
			wp_update_post( array( 'ID' => $id, 'post_status' => 'trash' ) );
			if ( $user ) {
				wp_mail( $user->user_email, 'About your Azadi Premium payment', sprintf( "Assalam o Alaikum %s,\n\nWe could not match your payment (transaction ID %s) to a transfer in our account. Please reply to this email or contact us on WhatsApp with your receipt and we will sort it out.\n\n— The Azadi Times", $user->display_name, get_post_meta( $id, 'txn', true ) ) );
			}
		}
		wp_safe_redirect( admin_url( 'admin.php?page=azadi-payments&done=' . $do ) );
		exit;
	}

	public static function payments_page() {
		$status = isset( $_GET['status'] ) && in_array( $_GET['status'], array( 'pending', 'publish', 'trash' ), true ) ? sanitize_key( $_GET['status'] ) : 'pending';
		$rows   = get_posts( array( 'post_type' => self::PAY, 'post_status' => $status, 'numberposts' => 100 ) );
		$tabs   = array( 'pending' => 'Waiting for review', 'publish' => 'Approved', 'trash' => 'Rejected' );
		echo '<div class="wrap"><h1>Azadi Premium — payments</h1>';
		if ( isset( $_GET['done'] ) ) {
			echo '<div class="notice notice-success is-dismissible"><p>' . ( 'approve' === $_GET['done'] ? 'Approved — the reader is Premium now and has been emailed.' : 'Rejected — the reader has been emailed.' ) . '</p></div>';
		}
		echo '<p>Check the transaction ID and amount in your JazzCash / Easypaisa / bank app, then approve. Approving adds 1 month or 1 year to the reader\'s membership.</p><ul class="subsubsub">';
		foreach ( $tabs as $k => $label ) {
			printf( '<li><a href="%s" %s>%s</a> | </li>', esc_url( admin_url( 'admin.php?page=azadi-payments&status=' . $k ) ), $k === $status ? 'class="current"' : '', esc_html( $label ) );
		}
		echo '</ul><table class="widefat striped" style="margin-top:12px"><thead><tr><th>Date</th><th>Reader</th><th>Plan</th><th>Amount</th><th>Method</th><th>Transaction ID</th><th>Screenshot</th><th>Membership</th><th></th></tr></thead><tbody>';
		if ( ! $rows ) {
			echo '<tr><td colspan="9">Nothing here.</td></tr>';
		}
		foreach ( $rows as $p ) {
			$uid  = (int) get_post_meta( $p->ID, 'user_id', true );
			$user = get_userdata( $uid );
			$img  = esc_url( get_post_meta( $p->ID, 'image', true ) );
			$plan = self::plan_of( $uid );
			echo '<tr>';
			echo '<td>' . esc_html( get_date_from_gmt( $p->post_date_gmt, 'j M Y H:i' ) ) . '</td>';
			echo '<td>' . ( $user ? '<a href="' . esc_url( get_edit_user_link( $uid ) ) . '"><strong>' . esc_html( $user->display_name ) . '</strong></a><br><small>' . esc_html( $user->user_email ) . '</small>' : 'deleted user' ) . '</td>';
			echo '<td>' . esc_html( ucfirst( get_post_meta( $p->ID, 'plan', true ) ) ) . '</td>';
			echo '<td>' . esc_html( get_post_meta( $p->ID, 'amount', true ) ) . '</td>';
			echo '<td>' . esc_html( get_post_meta( $p->ID, 'method', true ) ) . ( get_post_meta( $p->ID, 'note', true ) ? '<br><small>' . esc_html( get_post_meta( $p->ID, 'note', true ) ) . '</small>' : '' ) . '</td>';
			echo '<td><code>' . esc_html( get_post_meta( $p->ID, 'txn', true ) ) . '</code></td>';
			echo '<td>' . ( $img ? '<a href="' . $img . '" target="_blank" rel="noopener"><img src="' . $img . '" style="width:72px;height:72px;object-fit:cover;border-radius:6px" alt="screenshot"></a>' : '—' ) . '</td>';
			echo '<td>' . ( 'premium' === $plan['plan'] ? 'Premium until ' . esc_html( gmdate( 'j M Y', $plan['plan_expires'] ) ) : 'Free' ) . '</td>';
			echo '<td>';
			if ( 'pending' === $p->post_status ) {
				$url = function ( $do ) use ( $p ) {
					return esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=azadi_payment&do=' . $do . '&id=' . $p->ID ), 'azadi_pay_' . $p->ID ) );
				};
				echo '<a class="button button-primary" href="' . $url( 'approve' ) . '">Approve</a> <a class="button" href="' . $url( 'reject' ) . '" onclick="return confirm(\'Reject this payment? The reader will be emailed.\')">Reject</a>';
			}
			echo '</td></tr>';
		}
		echo '</tbody></table></div>';
	}

	/* ------------------------------------------------------------ admin */

	public static function profile_fields( $user ) {
		if ( ! current_user_can( 'edit_users' ) ) {
			return;
		}
		$p   = self::plan_of( $user->ID );
		$exp = (int) get_user_meta( $user->ID, 'azadi_plan_expires', true );
		wp_nonce_field( 'azadi_plan', 'azadi_plan_nonce' );
		echo '<h2>Azadi membership</h2><table class="form-table"><tr><th>Plan</th><td>';
		printf( '<select name="azadi_plan"><option value="free">Free account</option><option value="premium" %s>Premium</option></select>', selected( 'premium', get_user_meta( $user->ID, 'azadi_plan', true ), false ) );
		echo ' &nbsp; <span class="description">Status now: <strong>' . ( 'premium' === $p['plan'] ? 'Premium' : 'Free' ) . '</strong></span></td></tr>';
		printf( '<tr><th>Premium until</th><td><input type="date" name="azadi_plan_expires" value="%s" /> <p class="description">Quick extend: <label><input type="radio" name="azadi_plan_add" value="30"> +1 month</label> &nbsp; <label><input type="radio" name="azadi_plan_add" value="365"> +1 year</label></p></td></tr>', $exp ? esc_attr( gmdate( 'Y-m-d', $exp ) ) : '' );
		printf( '<tr><th>Signed up with</th><td>%s</td></tr></table>', esc_html( get_user_meta( $user->ID, 'azadi_signup_source', true ) ?: 'WordPress' ) );
	}

	public static function save_profile( $user_id ) {
		if ( ! current_user_can( 'edit_users' ) || ! isset( $_POST['azadi_plan_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['azadi_plan_nonce'] ) ), 'azadi_plan' ) ) {
			return;
		}
		$plan = isset( $_POST['azadi_plan'] ) ? sanitize_key( $_POST['azadi_plan'] ) : 'free';
		if ( 'premium' !== $plan ) {
			delete_user_meta( $user_id, 'azadi_plan' );
			delete_user_meta( $user_id, 'azadi_plan_expires' );
			return;
		}
		$exp = ! empty( $_POST['azadi_plan_expires'] ) ? strtotime( sanitize_text_field( wp_unslash( $_POST['azadi_plan_expires'] ) ) . ' 23:59:59 UTC' ) : 0;
		if ( ! empty( $_POST['azadi_plan_add'] ) ) {
			$exp = max( time(), (int) $exp ) + absint( $_POST['azadi_plan_add'] ) * DAY_IN_SECONDS;
		}
		if ( ! $exp ) {
			$exp = time() + 30 * DAY_IN_SECONDS;
		}
		self::set_premium( $user_id, $exp );
	}

	public static function admin_menu() {
		add_options_page( 'Azadi Membership', 'Azadi Membership', 'manage_options', 'azadi-membership', array( __CLASS__, 'settings_page' ) );
	}

	public static function register_settings() {
		register_setting( 'azadi_members', self::OPT, array(
			'type'              => 'array',
			'sanitize_callback' => function ( $in ) {
				$old = wp_parse_args( get_option( self::OPT, array() ), self::defaults() );
				$out = array();
				foreach ( self::defaults() as $k => $v ) {
					$val = isset( $in[ $k ] ) ? $in[ $k ] : '';
					switch ( $k ) {
						case 'enabled':
							$out[ $k ] = empty( $val ) ? 0 : 1;
							break;
						case 'free_premium_reads':
							$out[ $k ] = min( 50, absint( $val ) );
							break;
						case 'checkout_monthly_url':
						case 'checkout_yearly_url':
							$out[ $k ] = esc_url_raw( trim( $val ) );
							break;
						case 'payment_instructions':
							$out[ $k ] = sanitize_textarea_field( $val );
							break;
						case 'webhook_secret':
							$out[ $k ] = $val ? sanitize_text_field( $val ) : $old[ $k ];
							break;
						default:
							$out[ $k ] = sanitize_text_field( $val );
					}
				}
				return $out;
			},
		) );
	}

	public static function settings_page() {
		$o = wp_parse_args( get_option( self::OPT, array() ), self::defaults() );
		$row = function ( $k, $label, $help = '', $type = 'text' ) use ( $o ) {
			$name = esc_attr( self::OPT . '[' . $k . ']' );
			echo '<tr><th scope="row"><label for="' . esc_attr( $k ) . '">' . esc_html( $label ) . '</label></th><td>';
			if ( 'textarea' === $type ) {
				echo '<textarea id="' . esc_attr( $k ) . '" name="' . $name . '" rows="5" class="large-text">' . esc_textarea( $o[ $k ] ) . '</textarea>';
			} elseif ( 'checkbox' === $type ) {
				echo '<label><input type="checkbox" id="' . esc_attr( $k ) . '" name="' . $name . '" value="1" ' . checked( ! empty( $o[ $k ] ), true, false ) . ' /> ' . wp_kses_post( $help ) . '</label>';
				$help = '';
			} else {
				echo '<input type="' . esc_attr( $type ) . '" id="' . esc_attr( $k ) . '" name="' . $name . '" value="' . esc_attr( $o[ $k ] ) . '" class="regular-text" />';
			}
			if ( $help ) {
				echo '<p class="description">' . wp_kses_post( $help ) . '</p>';
			}
			echo '</td></tr>';
		};
		echo '<div class="wrap"><h1>Azadi Membership</h1><p>Plans shown on <code>/membership/</code>. To make someone Premium by hand: <strong>Users → Edit → Azadi membership</strong>. To lock a story: tick <strong>Premium (members only)</strong> when editing the post.</p>';
		echo '<form method="post" action="options.php">';
		settings_fields( 'azadi_members' );
		echo '<table class="form-table" role="presentation">';
		$row( 'enabled', 'Premium membership', 'Show the Premium plan and “Go Premium” buttons on the site', 'checkbox' );
		$row( 'price_monthly', 'Monthly price (Pakistan)', 'e.g. Rs 299' );
		$row( 'price_yearly', 'Yearly price (Pakistan)', 'e.g. Rs 2,499' );
		$row( 'price_monthly_intl', 'Monthly price (abroad)', 'e.g. $2.99 or £2.49 — for readers outside Pakistan' );
		$row( 'price_yearly_intl', 'Yearly price (abroad)', 'e.g. $24.99' );
		$row( 'checkout_monthly_url', 'Card checkout link — monthly', 'Optional. A hosted payment / subscription link from your payment provider (e.g. Safepay). Leave empty to use the manual payment details below.', 'url' );
		$row( 'checkout_yearly_url', 'Card checkout link — yearly', 'Optional.', 'url' );
		$row( 'payment_instructions', 'Manual payment details', 'Shown to readers: your JazzCash / Easypaisa business account, Raast ID, bank IBAN. Readers upload the receipt screenshot; you approve it under <strong>Payments</strong> in the admin menu.', 'textarea' );
		$row( 'whatsapp', 'WhatsApp for payment proof', 'International format, e.g. 923001234567' );
		$row( 'free_premium_reads', 'Free Premium reads per month', 'For free (signed-in) accounts. 0 = none.', 'number' );
		$row( 'webhook_secret', 'Webhook secret', 'For payment providers / automations: <code>POST ' . esc_html( rest_url( 'azadi/v1/membership-webhook' ) ) . '</code> with header <code>X-Azadi-Webhook</code> and body <code>{"email":"…","plan":"premium","days":30}</code>.' );
		echo '</table>';
		submit_button();
		echo '</form></div>';
	}
}

register_activation_hook( __FILE__, function () {
	Azadi_Headless::activate();
	Azadi_Members::activate();
} );
Azadi_Headless::init();
Azadi_Members::init();
// upgrading from 1.2 without re-activating: create the webhook secret once
add_action( 'admin_init', function () {
	if ( ! get_option( Azadi_Members::OPT ) ) {
		Azadi_Members::activate();
	}
} );
