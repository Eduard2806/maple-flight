const https = require('https');

const SERPAPI_KEY = '34ef733149f97416f9d18a66b49737775cbb01f3c2c82b027251569188a7fa1e';

function searchGoogleFlights(departure_id, arrival_id, outbound_date) {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      engine: 'google_flights',
      departure_id: departure_id,
      arrival_id: arrival_id,
      outbound_date: outbound_date,
      currency: 'EUR',
      adults: '2',
      type: '2', // One-way trip
      deep_search: 'true',
      api_key: SERPAPI_KEY
    });

    const options = {
      hostname: 'serpapi.com',
      path: `/search?${params.toString()}`,
      method: 'GET'
    };

    console.log(`Searching: ${departure_id} → ${arrival_id} on ${outbound_date}`);

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve({ error: 'Parse error', raw: data });
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

async function testSearch() {
  console.log('Testing flight search for June 8, 2026...\n');
  
  try {
    // Test outbound: AMS → YYC
    const outbound = await searchGoogleFlights('AMS', 'YYC', '2026-06-08');
    
    if (outbound.error) {
      console.log('❌ Outbound Error:', outbound.error);
      return;
    }
    
    const outFlights = [...(outbound.best_flights || []), ...(outbound.other_flights || [])];
    console.log(`✅ Found ${outFlights.length} outbound flights (AMS → YYC)`);
    
    if (outFlights.length > 0) {
      const flight = outFlights[0];
      console.log(`   Best: €${flight.price} - ${flight.flights?.[0]?.airline}${flight.flights?.[0]?.flight_number}`);
    }
    
    console.log('\nWaiting 2 seconds...\n');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Test return: YVR → AMS  
    const returnFlight = await searchGoogleFlights('YVR', 'AMS', '2026-06-12');
    
    if (returnFlight.error) {
      console.log('❌ Return Error:', returnFlight.error);
      return;
    }
    
    const retFlights = [...(returnFlight.best_flights || []), ...(returnFlight.other_flights || [])];
    console.log(`✅ Found ${retFlights.length} return flights (YVR → AMS)`);
    
    if (retFlights.length > 0) {
      const flight = retFlights[0];
      console.log(`   Best: €${flight.price} - ${flight.flights?.[0]?.airline}${flight.flights?.[0]?.flight_number}`);
    }
    
    if (outFlights.length > 0 && retFlights.length > 0) {
      const total = outFlights[0].price + retFlights[0].price;
      console.log(`\n🎯 Total trip cost: €${total}`);
    }
    
  } catch (error) {
    console.log('❌ Search failed:', error.message);
  }
}

testSearch();
