export default async function handler(req, res) {
  // Extract the original path, excluding '/api'
  const urlPath = req.url.replace(/^\/api/, '');
  const backendUrl = process.env.BACKEND_API_URL || 'https://dental-plus-backend-production.up.railway.app';
  const apiKey = process.env.BACKEND_API_KEY || 'KLİNİK2026!xyz';

  // Construct the target URL
  const targetUrl = `${backendUrl}${urlPath}`;

  try {
    const options = {
      method: req.method,
      headers: {
        'Content-Type': req.headers['content-type'] || 'application/json',
        'x-api-key': encodeURIComponent(apiKey), // Encode non-ASCII characters
      },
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
