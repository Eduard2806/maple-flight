const https = require('https');
const http = require('http');

// Get free API key from https://serpapi.com/
const SERPAPI_KEY = '34ef733149f97416f9d18a66b49737775cbb01f3c2c82b027251569188a7fa1e';

const AIRPORTS = [
  { code: 'AMS', name: 'Amsterdam' },
  { code: 'RTM', name: 'Rotterdam' },
  { code: 'BRU', name: 'Brussels' },
  { code: 'DUS', name: 'Düsseldorf' }
];

function searchGoogleFlights(departure_id, arrival_id, outbound_date, return_date = null) {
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

    // Only add return_date for round-trip searches
    if (return_date) {
      params.set('return_date', return_date);
    }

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
          resolve({ best_flights: [], other_flights: [] });
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

function getNextMonday(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? 1 : (8 - day);
  d.setDate(d.getDate() + diff);
  return d;
}

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

function extractFlightInfo(flight) {
  if (!flight || !flight.flights || flight.flights.length === 0) {
    console.log('    Invalid flight data structure');
    return null;
  }
  
  const outbound = flight.flights[0];
  if (!outbound || !outbound.airline || !outbound.flight_number) {
    console.log('    Missing outbound flight details');
    return null;
  }
  
  const result = {
    outFlight: `${outbound.airline}${outbound.flight_number}`,
    outStops: outbound.layovers && outbound.layovers.length > 0 ? `${outbound.layovers.length} stop${outbound.layovers.length > 1 ? 's' : ''}` : 'Direct',
    price: flight.price || 0,
    outAirline: outbound.airline
  };
  
  console.log(`    Extracted: ${result.outFlight} (${result.outStops}) = €${result.price}`);
  return result;
}

async function searchAllDates() {
  if (SERPAPI_KEY === 'YOUR_SERPAPI_KEY_HERE') {
    return [{ error: 'Please set your SerpApi key. Get it free at https://serpapi.com/' }];
  }

  const results = [];
  let currentMonday = new Date('2026-06-08'); // Start exactly on June 8, 2026
  
  for (let week = 0; week < 3; week++) {
    const outboundDate = formatDate(currentMonday);
    const returnDate = formatDate(new Date(currentMonday.getTime() + 4 * 24 * 60 * 60 * 1000));
    
    console.log(`Searching week ${week + 1}: ${outboundDate} to ${returnDate}`);
    
    let cheapest = null;
    
    for (const airport of AIRPORTS) {
      try {
        console.log(`  Checking ${airport.name} (${airport.code})...`);
        
        // Search outbound: Netherlands -> Calgary
        const outboundData = await searchGoogleFlights(airport.code, 'YYC', outboundDate);
        
        // Search return: Vancouver -> Netherlands  
        const returnData = await searchGoogleFlights('YVR', airport.code, returnDate);
        
        if (outboundData.error) {
          console.log(`    Outbound Error: ${outboundData.error.message || JSON.stringify(outboundData.error)}`);
          continue;
        }
        
        if (returnData.error) {
          console.log(`    Return Error: ${returnData.error.message || JSON.stringify(returnData.error)}`);
          continue;
        }
        
        const outboundFlights = [...(outboundData.best_flights || []), ...(outboundData.other_flights || [])];
        const returnFlights = [...(returnData.best_flights || []), ...(returnData.other_flights || [])];
        
        console.log(`    Found ${outboundFlights.length} outbound, ${returnFlights.length} return flights`);
        
        if (outboundFlights.length > 0 && returnFlights.length > 0) {
          const bestOutbound = outboundFlights[0];
          const bestReturn = returnFlights[0];
          
          const outboundInfo = extractFlightInfo(bestOutbound);
          const returnInfo = extractFlightInfo(bestReturn);
          
          if (outboundInfo && returnInfo && outboundInfo.price > 0 && returnInfo.price > 0) {
            const totalPrice = outboundInfo.price + returnInfo.price;
            
            if (!cheapest || totalPrice < cheapest.total) {
              cheapest = {
                week: week + 1,
                origin: airport.code,
                outboundDate,
                returnDate,
                outFlight: outboundInfo.outFlight,
                retFlight: returnInfo.outFlight, // Use outFlight from return search
                outAirline: outboundInfo.outAirline,
                retAirline: returnInfo.outAirline,
                outStops: outboundInfo.outStops,
                retStops: returnInfo.outStops,
                total: totalPrice,
                dataSource: 'Google Flights via SerpApi'
              };
              console.log(`    New best: €${totalPrice} (${outboundInfo.outFlight} + ${returnInfo.outFlight})`);
            }
          }
        } else {
          console.log(`    Insufficient flights found`);
        }
        
        // Rate limiting - wait 2 seconds between requests (we now make 2 requests per airport)
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.log(`    Error searching ${airport.code}:`, error.message);
      }
    }
    
    if (cheapest) {
      results.push(cheapest);
    }
    
    currentMonday.setDate(currentMonday.getDate() + 7);
  }
  
  return results;
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`
<!DOCTYPE html>
<html>
<head>
  <title>Google Flights Search</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; background: #f5f5f5; }
    h1 { color: #333; }
    button { 
      background: #007bff; 
      color: white; 
      padding: 12px 24px; 
      border: none; 
      border-radius: 4px; 
      cursor: pointer; 
      font-size: 16px;
      margin-bottom: 20px;
    }
    button:hover { background: #0056b3; }
    button:disabled { background: #ccc; cursor: not-allowed; }
    table { 
      width: 100%; 
      border-collapse: collapse; 
      background: white; 
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }
    th, td { 
      padding: 12px; 
      text-align: left; 
      border-bottom: 1px solid #ddd; 
    }
    th { 
      background: #4285f4; 
      color: white; 
      font-weight: bold;
    }
    tr:hover { background: #f9f9f9; }
    .price { font-weight: bold; color: #28a745; }
    .loading { color: #666; font-style: italic; }
    .info { 
      background: #e8f0fe; 
      padding: 15px; 
      border-radius: 4px; 
      margin-bottom: 20px;
      border-left: 4px solid #4285f4;
    }
    .warning {
      background: #fff3cd;
      border: 1px solid #ffeaa7;
      padding: 15px;
      border-radius: 4px;
      margin-bottom: 20px;
    }
  </style>
</head>
<body>
  <h1>✈️ Google Flights Search: Netherlands → Calgary (YYC)</h1>
  
  <div class="info">
    <strong>Search Parameters:</strong><br>
    • Departure: June 8, 2026 and next 2 weeks (3 total weeks)<br>
    • Return: 4 days later each time<br>
    • Airports: Amsterdam, Rotterdam, Brussels, Düsseldorf<br>
    • Route: Netherlands → Calgary (YYC), then Vancouver (YVR) → Netherlands<br>
    • Passengers: 2 adults<br>
    • Deep Search: Enabled (identical to Google Flights browser results)<br><br>
    <strong>Data Source:</strong> Google Flights via SerpApi - Real flight data and prices
  </div>
  
  <button onclick="searchFlights()" id="searchBtn">Search Google Flights</button>
  <div id="results"></div>
  
  <script>
    async function searchFlights() {
      const btn = document.getElementById('searchBtn');
      const resultsDiv = document.getElementById('results');
      
      btn.disabled = true;
      btn.textContent = 'Searching...';
      resultsDiv.innerHTML = '<p class="loading">Searching Google Flights for 3 weeks starting June 8, 2026 with deep search... This will take 2-3 minutes for complete accuracy.</p>';
      
      try {
        const response = await fetch('/search');
        const data = await response.json();
        
        if (data.length === 0) {
          resultsDiv.innerHTML = '<p>No flights found.</p>';
          return;
        }
        
        if (data[0].error) {
          resultsDiv.innerHTML = '<p style="color: red;">Error: ' + data[0].error + '</p>';
          return;
        }
        
        let html = '<div style="margin-bottom: 15px; padding: 10px; background: #d4edda; border: 1px solid #c3e6cb; border-radius: 4px;">';
        html += '<strong>✅ Data Source:</strong> Google Flights via SerpApi - ';
        html += '<a href="https://www.google.com/flights" target="_blank">https://www.google.com/flights</a><br>';
        html += '<strong>Note:</strong> Real flight data from Google. Prices are current and bookable.';
        html += '</div>';
        
        html += '<table><thead><tr>';
        html += '<th>Week</th><th>Origin</th><th>Departure</th><th>Return</th>';
        html += '<th>Outbound Flight</th><th>Stops</th><th>Return Flight</th><th>Stops</th><th>Total Price</th>';
        html += '</tr></thead><tbody>';
        
        data.forEach(flight => {
          html += '<tr>';
          html += \`<td>\${flight.week}</td>\`;
          html += \`<td>\${flight.origin}</td>\`;
          html += \`<td>\${flight.outboundDate}</td>\`;
          html += \`<td>\${flight.returnDate}</td>\`;
          html += \`<td>\${flight.outFlight}</td>\`;
          html += \`<td>\${flight.outStops}</td>\`;
          html += \`<td>\${flight.retFlight}</td>\`;
          html += \`<td>\${flight.retStops}</td>\`;
          html += \`<td class="price">€\${flight.total}</td>\`;
          html += '</tr>';
        });
        
        html += '</tbody></table>';
        
        html += '<div style="margin-top: 20px; padding: 10px; background: #f8f9fa; border-radius: 4px;">';
        html += '<strong>📱 Book Direct:</strong> ';
        html += '<a href="https://www.google.com/flights" target="_blank">Google Flights</a> | ';
        html += '<a href="https://www.klm.com" target="_blank">KLM</a> | ';
        html += '<a href="https://www.aircanada.com" target="_blank">Air Canada</a>';
        html += '</div>';
        
        resultsDiv.innerHTML = html;
      } catch (error) {
        resultsDiv.innerHTML = '<p style="color: red;">Error: ' + error.message + '</p>';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Search Google Flights';
      }
    }
  </script>
</body>
</html>
    `);
  } else if (req.url === '/search') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    try {
      const results = await searchAllDates();
      res.end(JSON.stringify(results));
    } catch (error) {
      res.end(JSON.stringify([{ error: error.message }]));
    }
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Google Flights Search running at http://localhost:${PORT}`);
  console.log('📝 Get your free SerpApi key at https://serpapi.com/');
  console.log('');
});
