import { useState } from 'react'
import './App.css'

const RECORD_TYPES = ['A', 'AAAA', 'MX', 'CNAME', 'TXT', 'NS']

// Map DNS resource record types to their integer values used by Google DoH API
const TYPE_MAP = {
  'A': 1,
  'NS': 2,
  'CNAME': 5,
  'MX': 15,
  'TXT': 16,
  'AAAA': 28
}

function App() {
  const [domain, setDomain] = useState('')
  const [recordType, setRecordType] = useState('A')
  const [loading, setLoading] = useState(false)
  
  // Results will now be an object grouping all record types, e.g { 'A': [], 'AAAA': [], 'MX': [] }
  const [results, setResults] = useState(null)
  const [error, setError] = useState(null)

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (!domain.trim()) return;

    setLoading(true);
    setError(null);
    setResults(null);

    // Clean up domain input incase user pastes a full URL
    let cleanDomain = domain.trim().toLowerCase();
    if (cleanDomain.startsWith('http://')) {
      cleanDomain = cleanDomain.substring(7);
    }
    if (cleanDomain.startsWith('https://')) {
      cleanDomain = cleanDomain.substring(8);
    }
    cleanDomain = cleanDomain.split('/')[0];

    try {
      // Fetch all required DNS records concurrently
      const fetchPromises = RECORD_TYPES.map(async (type) => {
        const typeInt = TYPE_MAP[type];
        const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(cleanDomain)}&type=${typeInt}`);
        
        if (!res.ok) {
          throw new Error('Error al consultar DNS');
        }

        const data = await res.json();
        
        // Status 3 is NXDOMAIN (domain doesn't exist at all). 
        if (data.Status === 3) {
          throw new Error('El dominio no existe (NXDOMAIN)');
        }

        return { type, records: data.Answer || [] };
      });

      const allResponses = await Promise.all(fetchPromises);
      
      const newResults = {};
      allResponses.forEach(item => {
        newResults[item.type] = item.records;
      });

      setResults(newResults);
    } catch (err) {
      if (err.message === 'El dominio no existe (NXDOMAIN)') {
         setError(err.message);
      } else {
         setError(err.message || 'Ocurrió un error consultando los DNS.');
      }
    } finally {
      setLoading(false);
    }
  }

  // Get current tab's records
  const currentRecords = results ? results[recordType] || [] : null;

  return (
    <div className="app-container">
      <header className="header">
        <h1>DNS Checker</h1>
        <p>Fast, privacy-first DNS record lookups</p>
      </header>

      <main>
        <form className="search-section" onSubmit={handleSearch}>
          <div className="input-group">
            <input 
              type="text" 
              className="domain-input" 
              placeholder="example.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              disabled={loading}
              autoComplete="off"
              spellCheck="false"
            />
            <button type="submit" className="search-btn" disabled={loading || !domain.trim()}>
              {loading ? <div className="loader"></div> : 'Lookup'}
            </button>
          </div>

          <div className="record-selector">
            {RECORD_TYPES.map(type => (
              <button
                key={type}
                type="button"
                className={`record-btn ${recordType === type ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  setRecordType(type);
                }}
              >
                {type}
                {results && results[type] !== undefined && (
                  <span style={{marginLeft: '0.4rem', fontSize: '0.85em', opacity: 0.8, fontWeight: 'normal'}}>
                    ({results[type].length})
                  </span>
                )}
              </button>
            ))}
          </div>
        </form>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {results && currentRecords !== null && (
          <div className="results-section">
            {currentRecords.length === 0 ? (
              <div className="empty-state">
                <p>No hay registros de tipo {recordType} para este dominio.</p>
              </div>
            ) : (
              currentRecords.map((record, index) => (
                <div key={index} className="result-card" style={{ animationDelay: `${index * 0.05}s` }}>
                  <div className="result-header">
                    <span className="record-type-badge">{recordType} Record</span>
                    <span className="result-ttl">TTL: {record.TTL}s</span>
                  </div>
                  <div className="result-data">
                    {record.data}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  )
}

export default App
