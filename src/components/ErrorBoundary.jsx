import { Component } from 'react'
import { download } from '../utils/download.js'
import { exportJSON, loadAllDays, loadFields, loadGenres, loadNotes, loadReflections } from '../utils/storage.js'

// If a screen throws while rendering, show this instead of a blank page. Your data lives in browser storage and isn't touched
// by a crash, so the panel offers a backup straight from storage (it doesn't depend on the broken screen's state).
// `scope="screen"` keeps the rest of the app (tabs, undo) working; `scope="app"` is the last-resort wrapper in main.jsx.
export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('Screen crashed:', error, info?.componentStack) }

  backup = () => {
    try { download('time-tracker-backup.json', exportJSON(loadGenres(), loadAllDays(), loadNotes(), loadFields(), loadReflections()), 'application/json') }
    catch (e) { alert('Could not make a backup from here: ' + e.message) }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const detail = `${error?.stack || error?.message || error}`
    return (
      <div className="crash" role="alert">
        <h2>Something went wrong{this.props.scope === 'screen' ? ' on this screen' : ''}</h2>
        <p>Your data is stored on this device and a crash doesn’t change it. {this.props.scope === 'screen' ? 'The other tabs should still work.' : ''}</p>
        <div className="btn-row">
          {this.props.scope === 'screen' && <button className="on" onClick={() => this.setState({ error: null })}>Try again</button>}
          <button className={this.props.scope === 'screen' ? '' : 'on'} onClick={() => location.reload()}>Reload</button>
          <button onClick={this.backup}>Download a backup</button>
        </div>
        <details>
          <summary>Technical details (send these to get it fixed)</summary>
          <pre className="crash-detail">{detail}</pre>
        </details>
      </div>
    )
  }
}
