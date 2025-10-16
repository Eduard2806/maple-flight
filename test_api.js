const https = require('https');

const RAPIDAPI_KEY = '081f5049f2msh7536971e8138d8bp1a11b4jsna0dcd2ac3d52';

function testSkyscannerAPI() {
  return new Promise((resolve, reject) => {
    const options = {
      method: 'GET',
      hostname: 'skyscanner-skyscanner-flight-search-v1.p.rapidapi.com',
      path: '/apiservices/browsequotes/v1.0/US/EUR/en-US/AMS-sky/YYC-sky/2025-06-09?inboundpartialdate=2025-06-13',
      headers: {
        'X-RapidAPI-Key': RAPIDAPI_KEY,
        'X-RapidAPI-Host': 'skyscanner-skyscanner-flight-search-v1.p.rapidapi.com'
      }
    };

    console.log('Testing Skyscanner API...');
    console.log('URL:', `https://${options.hostname}${options.path}`);
    console.log('API Key:', RAPIDAPI_KEY.substring(0, 10) + '...');

    const req = https.request(options, (res) => {
      let data = '';
      console.log('Status Code:', res.statusCode);
      console.log('Headers:', res.headers);
      
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        console.log('Response:', data);
        try {
          const parsed = JSON.parse(data);
          resolve(parsed);
        } catch (e) {
          resolve({ raw: data, error: 'Failed to parse JSON' });
        }
      });
    });

    req.on('error', (error) => {
      console.log('Request Error:', error);
      reject(error);
    });

    req.end();
  });
}

testSkyscannerAPI()
  .then(result => {
    console.log('\n=== API TEST RESULT ===');
    if (result.Quotes) {
      console.log('✅ API Working! Found', result.Quotes.length, 'quotes');
    } else if (result.error) {
      console.log('❌ API Error:', result.error);
    } else {
      console.log('⚠️ Unexpected response format');
    }
  })
  .catch(error => {
    console.log('❌ Connection failed:', error.message);
  });
