export default async function handler(req, res) {
  const urlPath = req.url.replace(/^\/api/, '');
  const backendUrl = (process.env.BACKEND_API_URL || 'https://web-production-66ba7.up.railway.app').replace(/\/$/, '');
  const apiKey = process.env.BACKEND_API_KEY || '';

  if (!backendUrl.startsWith('http')) {
    return res.status(500).json({ error: 'Proxy error', details: 'BACKEND_API_URL env var is missing or invalid' });
  }

  const targetUrl = `${backendUrl}${urlPath}`;

  try {
    const headers = {
      'Content-Type': req.headers['content-type'] || 'application/json',
      'X-API-Key': apiKey,
    };

    if (req.headers['authorization']) {
      headers['Authorization'] = req.headers['authorization'];
    }
    if (req.headers['x-user-id']) {
      headers['X-User-Id'] = req.headers['x-user-id'];
    }

    const options = {
      method: req.method,
      headers,
    };

    // Forward the body if present
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.body) {
      options.body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    }


    const response = await fetch(targetUrl, options);

    // Copy response back to client
    const data = await response.text();

    // Attempt to parse JSON if it is JSON
    try {
      res.status(response.status).json(JSON.parse(data));
    } catch {
      res.status(response.status).send(data);
    }

  } catch (error) {
    res.status(500).json({ error: 'Proxy error', details: error.message });
  }
}
