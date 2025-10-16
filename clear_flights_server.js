const https = require('https');
const http = require('http');

const SERPAPI_KEY = '34ef733149f97416f9d18a66b49737775cbb01f3c2c82b027251569188a7fa1e';

const AIRPORTS = [
  { code: 'AMS', name: 'Amsterdam' },
  { code: 'RTM', name: 'Rotterdam' },
  { code: 'BRU', name: 'Brussels' },
  { code: 'DUS', name: 'Düsseldorf' }
];

function searchOneWayFlight(origin, destination, date) {
  return new Promise((resolve, reject) => {
    const params = new URLSearchParams({
      engine: 'google_flights',
      departure_id: origin,
      arrival_id: destination,
      outbound_date: date,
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

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve({ best_flights: [], other_flights: [], error: 'Parse error' });
        }
      });
    });

    req.on('error', reject);
    req.end();
  });
}

function extractFlightDetails(flight) {
  if (!flight || !flight.flights || flight.flights.length === 0) {
    return null;
  }
  
  const segments = flight.flights;
  const firstSegment = segments[0];
  const lastSegment = segments[segments.length - 1];
  
  // Build route with all stops
  let route = firstSegment.departure_airport.id;
  let stops = [];
  
  segments.forEach((segment, index) => {
    if (index > 0) {
      stops.push(segment.departure_airport.id);
    }
    if (index === segments.length - 1) {
      route += ` → ${segment.arrival_airport.id}`;
    }
  });
  
  const stopInfo = stops.length > 0 ? `via ${stops.join(', ')}` : 'Direct';
  
  // Extract departure and arrival times
  const departureTime = firstSegment.departure_airport.time || 'Unknown';
  const arrivalTime = lastSegment.arrival_airport.time || 'Unknown';
  
  return {
    airline: firstSegment.airline,
    flightNumber: `${firstSegment.airline}${firstSegment.flight_number}`,
    route: route,
    stops: stopInfo,
    departureTime: departureTime,
    arrivalTime: arrivalTime,
    price: flight.price || 0,
    duration: flight.total_duration || 'Unknown'
  };
}

async function searchAllWeeks() {
  if (SERPAPI_KEY === 'YOUR_SERPAPI_KEY_HERE') {
    return [{ error: 'Please set your SerpApi key' }];
  }

  const results = [];
  let currentDate = new Date('2026-06-08');
  
  // Calculate total weeks: June 8 to end of July
  const endDate = new Date('2026-07-31');
  const totalWeeks = Math.ceil((endDate - currentDate) / (7 * 24 * 60 * 60 * 1000));
  
  for (let week = 0; week < totalWeeks; week++) {
    const outboundDate = currentDate.toISOString().split('T')[0];
    const returnDate = new Date(currentDate.getTime() + 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    console.log(`\nWeek ${week + 1}: ${outboundDate} to ${returnDate}`);
    
    let bestCombination = null;
    
    for (const airport of AIRPORTS) {
      console.log(`  Searching from ${airport.name} (${airport.code})...`);
      
      try {
        // OUTBOUND: Netherlands airport → Calgary (YYC)
        console.log(`    Outbound: ${airport.code} → YYC`);
        const outboundData = await searchOneWayFlight(airport.code, 'YYC', outboundDate);
        
        if (outboundData.error) {
          console.log(`    Outbound error: ${outboundData.error}`);
          continue;
        }
        
        const outboundFlights = [...(outboundData.best_flights || []), ...(outboundData.other_flights || [])];
        
        if (outboundFlights.length === 0) {
          console.log(`    No outbound flights found`);
          continue;
        }
        
        await new Promise(resolve => setTimeout(resolve, 2000)); // Rate limit
        
        // RETURN: Vancouver (YVR) → Netherlands airport
        console.log(`    Return: YVR → ${airport.code}`);
        const returnData = await searchOneWayFlight('YVR', airport.code, returnDate);
        
        if (returnData.error) {
          console.log(`    Return error: ${returnData.error}`);
          continue;
        }
        
        const returnFlights = [...(returnData.best_flights || []), ...(returnData.other_flights || [])];
        
        if (returnFlights.length === 0) {
          console.log(`    No return flights found`);
          continue;
        }
        
        // Get best combination
        const bestOutbound = extractFlightDetails(outboundFlights[0]);
        const bestReturn = extractFlightDetails(returnFlights[0]);
        
        if (bestOutbound && bestReturn && bestOutbound.price > 0 && bestReturn.price > 0) {
          const totalPrice = bestOutbound.price + bestReturn.price;
          
          console.log(`    Found: €${totalPrice} (${bestOutbound.flightNumber} + ${bestReturn.flightNumber})`);
          
          if (!bestCombination || totalPrice < bestCombination.totalPrice) {
            bestCombination = {
              week: week + 1,
              outboundDate,
              returnDate,
              origin: airport.code,
              originName: airport.name,
              
              // OUTBOUND: Netherlands → Calgary
              outboundFlight: bestOutbound.flightNumber,
              outboundRoute: bestOutbound.route,
              outboundStops: bestOutbound.stops,
              outboundDeparture: bestOutbound.departureTime,
              outboundArrival: bestOutbound.arrivalTime,
              outboundPrice: bestOutbound.price,
              outboundDuration: bestOutbound.duration,
              
              // RETURN: Vancouver → Netherlands  
              returnFlight: bestReturn.flightNumber,
              returnRoute: bestReturn.route,
              returnStops: bestReturn.stops,
              returnDeparture: bestReturn.departureTime,
              returnArrival: bestReturn.arrivalTime,
              returnPrice: bestReturn.price,
              returnDuration: bestReturn.duration,
              
              totalPrice: totalPrice
            };
          }
        }
        
        await new Promise(resolve => setTimeout(resolve, 2000)); // Rate limit
        
      } catch (error) {
        console.log(`    Error: ${error.message}`);
      }
    }
    
    if (bestCombination) {
      results.push(bestCombination);
      console.log(`  Best for week ${week + 1}: EUR${bestCombination.totalPrice} from ${bestCombination.originName}`);
    }
    
    currentDate.setDate(currentDate.getDate() + 7);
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
  <meta charset="UTF-8">
  <title>Flight Search: Netherlands to Calgary/Vancouver</title>
  <style>
    body { font-family: Arial, sans-serif; margin: 40px; background: #f5f5f5; }
    h1 { color: #333; }
    button { 
      background: #4285f4; 
      color: white; 
      padding: 12px 24px; 
      border: none; 
      border-radius: 4px; 
      cursor: pointer; 
      font-size: 16px;
      margin-bottom: 20px;
    }
    button:hover { background: #3367d6; }
    button:disabled { background: #ccc; cursor: not-allowed; }
    table { 
      width: 100%; 
      border-collapse: collapse; 
      background: white; 
      box-shadow: 0 2px 4px rgba(0,0,0,0.1);
      margin-bottom: 20px;
    }
    th, td { 
      padding: 12px; 
      text-align: left; 
      border-bottom: 1px solid #ddd; 
      vertical-align: top;
    }
    th { 
      background: #4285f4; 
      color: white; 
      font-weight: bold;
    }
    tr:hover { background: #f9f9f9; }
    .price { font-weight: bold; color: #28a745; font-size: 18px; }
    .route { font-family: monospace; font-size: 14px; }
    .stops { color: #666; font-style: italic; }
    .loading { color: #666; font-style: italic; }
    .info { 
      background: #e8f0fe; 
      padding: 15px; 
      border-radius: 4px; 
      margin-bottom: 20px;
      border-left: 4px solid #4285f4;
    }
    .outbound { background: #e8f5e8; }
    .return { background: #fff3e0; }
  </style>
</head>
<body>
  <h1>Flight Search: Netherlands to Calgary/Vancouver</h1>
  
  <div class="info">
    <strong>Trip Details:</strong><br>
    • OUTBOUND: Netherlands airports to Calgary (YYC)<br>
    • RETURN: Vancouver (YVR) to Netherlands airports<br>
    • Dates: June 8 - July 31, 2026 (all weeks, 4-day stays)<br>
    • Passengers: 2 adults<br>
    • Airlines: All airlines including KLM, WestJet, Air Canada, etc.<br>
    • All stops and connections will be clearly shown
  </div>
  
  <button onclick="searchFlights()" id="searchBtn">Search All Weeks</button>
  <div id="results"></div>
  
  <script>
    async function searchFlights() {
      const btn = document.getElementById('searchBtn');
      const resultsDiv = document.getElementById('results');
      
      btn.disabled = true;
      btn.textContent = 'Searching...';
      resultsDiv.innerHTML = '<p class="loading">Searching June-July 2026 across 4 airports... This will take 5-8 minutes with rate limiting.</p>';
      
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
        
        let html = '<table><thead><tr>';
        html += '<th>Week</th><th>Origin</th><th>Dates</th>';
        html += '<th>Outbound Flight<br><small>Netherlands to Calgary</small></th>';
        html += '<th>Return Flight<br><small>Vancouver to Netherlands</small></th>';
        html += '<th>Total Price</th>';
        html += '</tr></thead><tbody>';
        
        data.forEach(flight => {
          html += '<tr>';
          html += \`<td>\${flight.week}</td>\`;
          html += \`<td><strong>\${flight.originName}</strong><br><small>(\${flight.origin})</small></td>\`;
          html += \`<td>\${flight.outboundDate}<br>to \${flight.returnDate}</td>\`;
          
          // Outbound details
          html += '<td class="outbound">';
          html += \`<strong>\${flight.outboundFlight}</strong><br>\`;
          html += \`<span class="route">\${flight.outboundRoute}</span><br>\`;
          html += \`<span class="stops">\${flight.outboundStops}</span><br>\`;
          html += \`Depart: \${flight.outboundDeparture}<br>\`;
          html += \`Arrive: \${flight.outboundArrival}<br>\`;
          html += \`€\${flight.outboundPrice}\`;
          html += '</td>';
          
          // Return details  
          html += '<td class="return">';
          html += \`<strong>\${flight.returnFlight}</strong><br>\`;
          html += \`<span class="route">\${flight.returnRoute}</span><br>\`;
          html += \`<span class="stops">\${flight.returnStops}</span><br>\`;
          html += \`Depart: \${flight.returnDeparture}<br>\`;
          html += \`Arrive: \${flight.returnArrival}<br>\`;
          html += \`€\${flight.returnPrice}\`;
          html += '</td>';
          
          html += \`<td class="price">€\${flight.totalPrice}</td>\`;
          html += '</tr>';
        });
        
        html += '</tbody></table>';
        
        html += '<div style="margin-top: 20px; padding: 15px; background: #f8f9fa; border-radius: 4px;">';
        html += '<strong>Book Direct:</strong> ';
        html += '<a href="https://www.google.com/flights" target="_blank">Google Flights</a> | ';
        html += '<a href="https://www.klm.com" target="_blank">KLM</a> | ';
        html += '<a href="https://www.westjet.com" target="_blank">WestJet</a>';
        html += '</div>';
        
        resultsDiv.innerHTML = html;
      } catch (error) {
        resultsDiv.innerHTML = '<p style="color: red;">Error: ' + error.message + '</p>';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Search All Weeks';
      }
    }
  </script>
</body>
</html>
    `);
  } else if (req.url === '/search') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    try {
      const results = await searchAllWeeks();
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
  console.log(`\nFlight Search running at http://localhost:${PORT}`);
  console.log('Outbound: Netherlands to Calgary (YYC)');
  console.log('Return: Vancouver (YVR) to Netherlands');
  console.log('');
});
