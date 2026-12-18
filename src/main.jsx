import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import LifecycleBenefitNavigator from './LifecycleBenefitNavigator.jsx'
import EasyNavigator from './EasyNavigator.jsx'
import liveBudgets from './live-budgets.json'

function App() {
  const [full, setFull] = useState(false)
  if (!full) return <EasyNavigator onFull={() => { setFull(true); window.scrollTo(0, 0) }} />
  return (
    <>
      <div style={{ background: '#1F2A37', padding: '10px 16px', textAlign: 'center' }}>
        <button onClick={() => { setFull(false); window.scrollTo(0, 0) }} style={{ background: '#fff', border: 'none', borderRadius: 999, padding: '8px 16px', fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>← 쉬운 화면으로</button>
      </div>
      <LifecycleBenefitNavigator liveBudgets={liveBudgets} />
    </>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
