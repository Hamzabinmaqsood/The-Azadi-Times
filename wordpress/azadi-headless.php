<?php
/**
 * Plugin Name: Azadi Times Headless Bridge
 * Description: Connects WordPress to the new Next.js front end — instant cache refresh on publish, public author data, newsletter, reader accounts, comments, and redirecting the old theme to the new site.
 * Version:     1.2.0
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

	private static function public_user( WP_User $u ) {
		return array(
			'id'     => (int) $u->ID,
			'name'   => $u->display_name,
			'email'  => $u->user_email,
			'avatar' => get_avatar_url( $u->ID, array( 'size' => 96 ) ),
		);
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

register_activation_hook( __FILE__, array( 'Azadi_Headless', 'activate' ) );
Azadi_Headless::init();
