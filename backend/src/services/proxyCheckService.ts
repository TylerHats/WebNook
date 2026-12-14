import { Request } from 'express';
import {
  TrustProxySetting,
  isIpTrustedByList,
  isTrustProxyEnvLocked,
  normalizeIp,
  parseTrustProxy,
  suggestSubnetForPeer,
  validateTrustProxyInput
} from '../utils/proxyConfig';

const SPOOF_CANARY_IP = '198.51.100.77';

export interface ProxyCheckResult {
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
  headers: {
    x_forwarded_for: string;
    x_forwarded_proto: string;
    x_forwarded_host: string;
    forwarded: string;
  };
  spoofProbe: boolean;
  spoofProbePassed: boolean | null;
  verdict: 'pass' | 'warn' | 'fail';
  checks: Array<{
    id: string;
    status: 'pass' | 'warn' | 'fail';
    label: string;
    detail: string;
  }>;
}

function isPrivateOrLocal(ip: string): boolean {
  if (!ip) return false;
  if (ip === '::1' || ip.startsWith('127.') || ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) {
    return true;
  }
  const m = /^172\.(\d+)\./.exec(ip);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  const lower = ip.toLowerCase();
  return lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
}

function resolveClientIpForSetting(peerIp: string, rawXff: string, setting: TrustProxySetting): string {
  if (!peerIp) return 'unknown';
  if (setting === false) return peerIp;
  if (typeof setting === 'number') {
    const hops = rawXff
      .split(',')
      .map(s => normalizeIp(s))
      .filter(Boolean);
    const chain = [...hops, peerIp];
    const idx = Math.max(0, chain.length - 1 - setting);
    return chain[idx] || peerIp;
  }
  if (!isIpTrustedByList(peerIp, setting)) {
    return peerIp;
  }
  const hops = rawXff
    .split(',')
    .map(s => normalizeIp(s))
    .filter(Boolean);
  for (let i = hops.length - 1; i >= 0; i--) {
    if (!isIpTrustedByList(hops[i], setting)) {
      return hops[i];
    }
  }
  return hops[0] || peerIp;
}

export function inspectProxyRequest(
  req: Pick<Request, 'headers' | 'socket' | 'protocol'> & { app?: any },
  candidateTrustRaw?: string,
  spoofProbe = false,
  activeSettingStr?: string
): ProxyCheckResult {
  const peerIp = normalizeIp(req.socket?.remoteAddress) || 'unknown';
  const peerIsPrivate = isPrivateOrLocal(peerIp);
  const suggestedSubnet = suggestSubnetForPeer(peerIp);
  const envLocked = isTrustProxyEnvLocked();

  const currentAppTrust = envLocked
    ? String(process.env.TRUST_PROXY || 'false')
    : activeSettingStr !== undefined
      ? activeSettingStr
      : String(req.app?.get?.('trust proxy') ?? 'false');

  let candidateValid = true;
  let candidateError = '';
  let evalSetting: TrustProxySetting = parseTrustProxy(currentAppTrust);
  let evaluatedTrust = String(currentAppTrust || 'false');

  if (candidateTrustRaw !== undefined) {
    const trimmed = candidateTrustRaw.trim();
    const validation = validateTrustProxyInput(trimmed);
    if (!validation.ok) {
      candidateValid = false;
      candidateError = validation.error;
      evaluatedTrust = trimmed;
      evalSetting = false;
    } else {
      evaluatedTrust = validation.value;
      evalSetting = parseTrustProxy(validation.value);
    }
  }

  const rawXff = String(req.headers['x-forwarded-for'] || '');
  const rawXfp = String(req.headers['x-forwarded-proto'] || '');
  const rawXfh = String(req.headers['x-forwarded-host'] || '');
  const rawFwd = String(req.headers.forwarded || '');
  const proxyHeadersSeen = Boolean(rawXff || rawXfp || rawXfh || rawFwd);

  const peerTrusted =
    candidateValid &&
    (evalSetting === true || typeof evalSetting === 'number' || isIpTrustedByList(peerIp, evalSetting));

  const resolvedClientIp = candidateValid
    ? resolveClientIpForSetting(peerIp, rawXff, evalSetting)
    : peerIp;

  const xfpFirst = rawXfp.split(',')[0].trim().toLowerCase();
  const xfhFirst = rawXfh.split(',')[0].trim();
  const socketEncrypted = Boolean((req.socket as any)?.encrypted);
  const effectiveScheme = socketEncrypted || (peerTrusted && xfpFirst === 'https') ? 'https' : 'http';
  const effectiveHost = (peerTrusted && xfhFirst ? xfhFirst : String(req.headers.host || '')).trim();

  const checks: ProxyCheckResult['checks'] = [];
  let verdict: 'pass' | 'warn' | 'fail' = 'pass';

  if (!candidateValid) {
    verdict = 'fail';
    checks.push({
      id: 'trust_syntax',
      status: 'fail',
      label: 'Trusted proxy configuration',
      detail: candidateError
    });
  } else if (evalSetting === true) {
    verdict = 'warn';
    checks.push({
      id: 'trust_wildcard',
      status: 'warn',
      label: 'Wildcard proxy trust',
      detail: 'Trusting every proxy hop allows X-Forwarded-For spoofing unless your container port is firewalled.'
    });
  }

  if (proxyHeadersSeen && !peerTrusted) {
    verdict = 'fail';
    checks.push({
      id: 'peer_trust',
      status: 'fail',
      label: 'Reverse proxy peer trust',
      detail: `Forwarded headers arrived from '${peerIp}', which is NOT trusted by '${evaluatedTrust}'. Try '${suggestedSubnet}' or 'uniquelocal'.`
    });
  } else if (proxyHeadersSeen && peerTrusted) {
    checks.push({
      id: 'peer_trust',
      status: 'pass',
      label: 'Reverse proxy peer trust',
      detail: `Proxy peer '${peerIp}' is trusted. Resolved client IP: ${resolvedClientIp}.`
    });
  } else {
    checks.push({
      id: 'peer_trust',
      status: 'pass',
      label: 'Connection mode',
      detail: `Direct connection from '${peerIp}' (no forwarded headers present).`
    });
  }

  if (proxyHeadersSeen) {
    if (xfpFirst === 'https' && !peerTrusted) {
      if (verdict === 'pass') verdict = 'warn';
      checks.push({
        id: 'forwarded_proto',
        status: 'fail',
        label: 'Forwarded HTTPS awareness',
        detail: 'X-Forwarded-Proto: https is ignored because the proxy peer is not trusted, so Secure cookies and links may break.'
      });
    } else {
      checks.push({
        id: 'forwarded_proto',
        status: 'pass',
        label: 'Effective scheme & host',
        detail: effectiveHost ? `${effectiveScheme}://${effectiveHost}` : effectiveScheme
      });
    }
  }

  let spoofProbePassed: boolean | null = null;
  if (spoofProbe) {
    if (!candidateValid) {
      spoofProbePassed = false;
      verdict = 'fail';
      checks.push({
        id: 'spoof_probe',
        status: 'fail',
        label: 'Spoofed X-Forwarded-For defense',
        detail: 'Rejected because the candidate Trusted Proxy configuration is invalid.'
      });
    } else if (resolvedClientIp === SPOOF_CANARY_IP) {
      spoofProbePassed = false;
      verdict = 'fail';
      checks.push({
        id: 'spoof_probe',
        status: 'fail',
        label: 'Spoofed X-Forwarded-For defense',
        detail: `Canary IP ${SPOOF_CANARY_IP} was accepted as the client IP! Restrict proxy trust instead of trusting all hops.`
      });
    } else {
      spoofProbePassed = true;
      checks.push({
        id: 'spoof_probe',
        status: 'pass',
        label: 'Spoofed X-Forwarded-For defense',
        detail: `Injected canary X-Forwarded-For (${SPOOF_CANARY_IP}) was ignored or stripped by your proxy; client IP resolved to '${resolvedClientIp}'.`
      });
    }
  }

  return {
    peerIp,
    peerIsPrivate,
    peerTrusted,
    suggestedSubnet,
    activeTrust: currentAppTrust,
    evaluatedTrust,
    envLocked,
    candidateValid,
    candidateError,
    resolvedClientIp,
    effectiveScheme,
    effectiveHost,
    proxyHeadersSeen,
    headers: {
      x_forwarded_for: rawXff,
      x_forwarded_proto: rawXfp,
      x_forwarded_host: rawXfh,
      forwarded: rawFwd
    },
    spoofProbe,
    spoofProbePassed,
    verdict,
    checks
  };
}
