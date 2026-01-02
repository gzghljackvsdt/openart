import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { targetUrl, method = 'GET', body } = await req.json();
    const authHeader = req.headers.get('Authorization');

    if (!targetUrl) {
      return NextResponse.json({ error: 'Missing targetUrl' }, { status: 400 });
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': authHeader || '',
    };

    const options: RequestInit = {
      method,
      headers,
    };

    if (method !== 'GET' && body) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(targetUrl, options);
    
    // Attempt to parse JSON response
    let data;
    try {
      data = await response.json();
      
      // Log polling responses for debugging
      if (targetUrl.includes('task-result')) {
          console.log(`[Proxy Polling] Status: ${response.status}`, JSON.stringify(data).substring(0, 500));
      } else if (targetUrl.includes('z-image-turbo')) {
          console.log(`[Proxy Create Task] Status: ${response.status}`, JSON.stringify(data));
      }
      
    } catch (e) {
      console.error("Failed to parse response JSON", e);
      return NextResponse.json(
        { error: 'Invalid JSON response from upstream', details: await response.text() }, 
        { status: response.status }
      );
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error('Proxy error:', error);
    return NextResponse.json({ error: 'Internal Server Error', details: String(error) }, { status: 500 });
  }
}
