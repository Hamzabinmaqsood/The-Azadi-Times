'use client'

export default function UrduError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container empty">
      <h1>کچھ غلط ہو گیا</h1>
      <p>یہ صفحہ اس وقت لوڈ نہیں ہو سکا۔ براہ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔</p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
        <button className="btn btn-red" onClick={reset}>دوبارہ کوشش کریں</button>
        <a href="/urdu/" className="btn btn-ghost">سرورق</a>
      </div>
    </div>
  )
}
