import { useState } from 'react'
import './App.css'
import KPIDashboard from './components/Dashboard'

function App() {
  const [count, setCount] = useState(0)

  return (
    <>
    <KPIDashboard/>
    </>
  )
}

export default App
