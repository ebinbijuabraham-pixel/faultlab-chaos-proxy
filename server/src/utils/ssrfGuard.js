/**
 * Validates upstream target URLs against Server-Side Request Forgery (SSRF) risks.
 * Blocks cloud instance metadata hosts and private network ranges, while explicitly
 * permitting FaultLab's built-in /api/sandbox/* microservices on localhost/127.0.0.1.
 */
const BLOCKED_HOSTNAMES = new Set([
  'metadata.google.internal',
  'metadata',
  '169.254.169.254',
  '0.0.0.0',
  '::',
  '[::]',
]);

function isPrivateIp(hostname) {
  // IPv4 private / link-local / loopback ranges
  const ipv4Match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4Match) return false;
  const [, a, b] = ipv4Match.map(Number);

  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 cloud metadata / link-local
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 0) return true;
  return false;
}

export function validateUpstreamUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, reason: 'Target URL must be a valid absolute URL (e.g. https://api.example.com).' };
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    return { valid: false, reason: 'Only http:// and https:// protocols are permitted.' };
  }

  const host = parsed.hostname.toLowerCase();

  if (BLOCKED_HOSTNAMES.has(host)) {
    return {
      valid: false,
      reason: `Host "${host}" is blocked by SSRF security policy (cloud metadata / wildcard address).`,
    };
  }

  const isLocalLoopback = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  if (isLocalLoopback) {
    // Allow built-in FaultLab sandbox routes on local loopback
    if (parsed.pathname.startsWith('/api/sandbox/')) {
      return { valid: true, parsed };
    }
    return {
      valid: false,
      reason: 'Localhost targets are restricted to built-in /api/sandbox/* endpoints to prevent local port probing.',
    };
  }

  if (isPrivateIp(host)) {
    return {
      valid: false,
      reason: `Private network IP "${host}" is blocked by SSRF security policy.`,
    };
  }

  return { valid: true, parsed };
}
