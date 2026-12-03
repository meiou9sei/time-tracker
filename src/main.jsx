import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './styles/index.js'

ReactDOM.createRoot(document.getElementById('root')).render(<ErrorBoundary scope="app"><App /></ErrorBoundary>)
