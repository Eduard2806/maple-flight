const https = require('https');

const SERPAPI_KEY = '34ef733149f97416f9d18a66b49737775cbb01f3c2c82b027251569188a7fa1e';

function searchFlights(origin, destination, date) {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      engine: 'google_flights',
      departure_id: origin,
      arrival_id: destination,
      outbound_date: date,
      currency: 'EUR',
      adults: '2',
      type: '2',
      deep_search: 'true',
      api_key: SERPAPI_KEY
    });

    const options = {
      hostname: 'serpapi.com',
      path: `/search?${params.toString()}`,
      method: 'GET'
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve({ error: 'Parse error' });
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

async function testKLM() {
  console.log('Testing for KLM flights: AMS -> YYC on 2026-07-06...\n');
  
  const data = await searchFlights('AMS', 'YYC', '2026-07-06');
  
  if (data.error) {
    console.log('Error:', data.error);
    return;
  }
  
  const allFlights = [...(data.best_flights || []), ...(data.other_flights || [])];
  console.log(`Found ${allFlights.length} total flights\n`);
  
  const airlines = new Set();
  let klmFound = false;
  
  allFlights.forEach((flight, index) => {
    if (flight.flights && flight.flights[0]) {
      const airline = flight.flights[0].airline;
      const flightNum = flight.flights[0].flight_number;
      airlines.add(airline);
      
      if (airline === 'KLM') {
        klmFound = true;
        console.log(`✓ KLM Flight Found: KLM${flightNum} - EUR${flight.price}`);
      }
      
      if (index < 5) { // Show first 5 flights
        console.log(`${index + 1}. ${airline}${flightNum} - EUR${flight.price}`);
      }
    }
  });
  
  console.log(`\nAirlines found: ${Array.from(airlines).join(', ')}`);
  console.log(`KLM included: ${klmFound ? 'YES' : 'NO'}`);
}

testKLM();
