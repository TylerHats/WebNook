import React, { useState } from 'react';
import { ShieldCheck, Activity, AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';

interface ProxyCheckItem {
  id: string;
  status: 'pass' | 'warn' | 'fail';
  label: string;
  detail: string;
}

interface ProxyCheckResponse {
  peerIp: string;
  peerIsPrivate: boolean;
  peerTrusted: boolean;
  suggestedSubnet: string;
  activeTrust: string;
  evaluatedTrust: string;
  envLocked: boolean;
  candidateValid: boolean;
  candidateError: string;
  resolvedClientIp: string;
  effectiveScheme: string;
  effectiveHost: string;
  proxyHeadersSeen: boolean;
  spoofProbe: boolean;
  spoofProbePassed: boolean | null;
  verdict: 'pass' | 'warn' | 'fail';
  checks: ProxyCheckItem[];
}

interface ReverseProxySetupProps {
  value: string;
  onChange: (nextVal: string) => void;
  checkEndpoint: string;
  envLocked?: boolean;
}

export const ReverseProxySetup: React.FC<ReverseProxySetupProps> = ({
  value,
  onChange,
  checkEndpoint,
  envLocked = false
}) => {
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<ProxyCheckResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const normalized = (value || 'false').trim();
  const isDirect = !normalized || normalized.toLowerCase() === 'false' || normalized === '0' || normalized.toLowerCase() === 'off';
  const locked = envLocked || Boolean(result?.envLocked);

  const handleModeChange = (behindProxy: boolean) => {
    if (!behindProxy) {
      onChange('false');
    } else if (isDirect) {
      onChange(result?.suggestedSubnet || 'uniquelocal');
    }
  };

  const runProbe = async (applyDetectedSubnet = false) => {
    setTesting(true);
    setErrorMsg('');
    try {
      const candidate = applyDetectedSubnet ? '' : normalized || 'false';
      const url = applyDetectedSubnet
        ? checkEndpoint
        : locked
          ? `${checkEndpoint}?spoofProbe=1`
          : `${checkEndpoint}?trust=${encodeURIComponent(candidate)}&spoofProbe=1`;
      const res = await fetch(url, {
        credentials: 'same-origin',
        headers: applyDetectedSubnet ? {} : { 'X-Forwarded-For': '198.51.100.77' }
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Proxy inspection request failed.');
      } else {
        setResult(data);
        if (applyDetectedSubnet && data.suggestedSubnet) {
          onChange(data.suggestedSubnet);
        }
      }
    } catch {
      setErrorMsg('Network error running proxy inspection.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      style={{
        padding: '0.9rem 1rem',
        borderRadius: '10px',
        background: 'rgba(0,0,0,0.22)',
        border: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, fontSize: '0.88rem' }}>
          <ShieldCheck size={17} color="var(--accent-color)" />
          <span>Reverse Proxy &amp; Real Client IP Setup</span>
        </div>
        {result && (
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.15rem 0.55rem',
              borderRadius: '999px',
              background:
                result.verdict === 'pass'
                  ? 'rgba(34, 197, 94, 0.2)'
                  : result.verdict === 'warn'
                    ? 'rgba(245, 158, 11, 0.2)'
                    : 'rgba(239, 68, 68, 0.2)',
              color:
                result.verdict === 'pass' ? '#4ade80' : result.verdict === 'warn' ? '#fbbf24' : '#f87171'
            }}
          >
            {result.verdict.toUpperCase()}
          </span>
        )}
      </div>

      <p style={{ fontSize: '0.78rem', opacity: 0.78, margin: 0, lineHeight: 1.45 }}>
        Only honor <code>X-Forwarded-For</code> and <code>X-Forwarded-Proto</code> from reverse proxies you trust so clients cannot spoof rate-limit IPs or downgrade HTTPS cookies.
      </p>

      {locked && (
        <div style={{ fontSize: '0.78rem', color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>The <code>TRUST_PROXY</code> environment variable is set and takes precedence over database settings.</span>
        </div>
      )}

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', fontSize: '0.84rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
          <input
            type="radio"
            checked={isDirect}
            disabled={locked}
            onChange={() => handleModeChange(false)}
          />
          <span>Direct access (no reverse proxy)</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
          <input
            type="radio"
            checked={!isDirect}
            disabled={locked}
            onChange={() => handleModeChange(true)}
          />
          <span>Behind Reverse Proxy (Caddy / Nginx / Traefik / Cloudflare)</span>
        </label>
      </div>

      {!isDirect && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
            <button type="button" disabled={locked} onClick={() => onChange('loopback')} className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.35rem 0.65rem' }}>
              Loopback Only
            </button>
            <button type="button" disabled={locked} onClick={() => onChange('uniquelocal')} className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.35rem 0.65rem' }}>
              Private / Docker (uniquelocal)
            </button>
            <button type="button" disabled={locked || testing} onClick={() => runProbe(true)} className="btn-secondary" style={{ fontSize: '0.76rem', padding: '0.35rem 0.65rem' }}>
              Use Detected Subnet{result?.suggestedSubnet ? ` (${result.suggestedSubnet})` : ''}
            </button>
          </div>

          <input
            type="text"
            disabled={locked}
            value={isDirect ? '' : value}
            onChange={e => onChange(e.target.value)}
            placeholder="e.g. 172.18.0.0/16,127.0.0.1/8 or uniquelocal"
            style={{
              width: '100%',
              padding: '0.55rem 0.7rem',
              borderRadius: 'var(--border-radius-btn)',
              background: 'rgba(0,0,0,0.25)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-main)',
              fontSize: '0.84rem'
            }}
          />
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => runProbe(false)}
          disabled={testing}
          className="btn-secondary"
          style={{ fontSize: '0.8rem', padding: '0.42rem 0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
        >
          <Activity size={14} />
          <span>{testing ? 'Testing...' : 'Test Proxy Setup'}</span>
        </button>
        {result && (
          <span style={{ fontSize: '0.77rem', opacity: 0.85 }}>
            Peer: <code>{result.peerIp}</code> → Resolved Client: <code>{result.resolvedClientIp}</code> ({result.effectiveScheme}://{result.effectiveHost || 'host'})
          </span>
        )}
      </div>

      {errorMsg && (
        <div style={{ fontSize: '0.78rem', color: '#f87171' }}>{errorMsg}</div>
      )}

      {result && result.checks.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.77rem' }}>
          {result.checks.map(chk => (
            <div key={chk.id} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.4rem' }}>
              {chk.status === 'pass' ? (
                <CheckCircle2 size={14} color="#4ade80" style={{ marginTop: '2px', flexShrink: 0 }} />
              ) : chk.status === 'warn' ? (
                <AlertTriangle size={14} color="#fbbf24" style={{ marginTop: '2px', flexShrink: 0 }} />
              ) : (
                <XCircle size={14} color="#f87171" style={{ marginTop: '2px', flexShrink: 0 }} />
              )}
              <span>
                <strong>{chk.label}:</strong> {chk.detail}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
