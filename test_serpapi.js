const https = require('https');

const SERPAPI_KEY = '34ef733149f97416f9d18a66b49737775cbb01f3c2c82b027251569188a7fa1e';

function testSerpApi() {
  const params = new URLSearchParams({
    engine: 'google_flights',
    departure_id: 'AMS',
    arrival_id: 'YYC',
    outbound_date: '2026-06-08',
    return_date: '2026-06-12',
    currency: 'EUR',
    adults: '2',
    deep_search: 'true',
    api_key: SERPAPI_KEY
  });

  const options = {
    hostname: 'serpapi.com',
    path: `/search?${params.toString()}`,
    method: 'GET'
  };

  console.log('Testing SerpApi Google Flights...');
  console.log('URL:', `https://serpapi.com/search?${params.toString()}`);

  const req = https.request(options, (res) => {
    let data = '';
    console.log('Status Code:', res.statusCode);
    
    res.on('data', (chunk) => data += chunk);
    res.on('end', () => {
      try {
        const parsed = JSON.parse(data);
        console.log('\n=== API RESPONSE ===');
        
        if (parsed.error) {
          console.log('❌ Error:', parsed.error);
        } else if (parsed.best_flights || parsed.other_flights) {
          console.log('✅ Success! Found flights:');
          console.log('Best flights:', (parsed.best_flights || []).length);
          console.log('Other flights:', (parsed.other_flights || []).length);
          
          if (parsed.best_flights && parsed.best_flights[0]) {
            const flight = parsed.best_flights[0];
            console.log('Sample flight:', {
              price: flight.price,
              flights: flight.flights?.length || 0,
              airline: flight.flights?.[0]?.airline,
              flight_number: flight.flights?.[0]?.flight_number
            });
          }
        } else {
          console.log('⚠️ Unexpected response structure');
          console.log('Keys:', Object.keys(parsed));
        }
      } catch (e) {
        console.log('❌ Failed to parse JSON');
        console.log('Raw response:', data.substring(0, 500));
      }
    });
  });

  req.on('error', (error) => {
    console.log('❌ Request failed:', error.message);
  });

  req.end();
}

testSerpApi();
