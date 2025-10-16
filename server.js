const https = require('https');
const http = require('http');
const fs = require('fs');

const API_KEY = 'AQQ0hOptq6vwjCH2MrQ9Tdhn0orY8Krn';
const API_SECRET = 'q0sqftyAf7u7nXkv';

const AIRPORTS = [
  { code: 'AMS', name: 'Amsterdam' },
  { code: 'RTM', name: 'Rotterdam' },
  { code: 'BRU', name: 'Brussels' },
  { code: 'DUS', name: 'Düsseldorf' }
];

function getToken() {
  return new Promise((resolve, reject) => {
    const data = `grant_type=client_credentials&client_id=${API_KEY}&client_secret=${API_SECRET}`;
    const options = {
      hostname: 'test.api.amadeus.com',
      path: '/v1/security/oauth2/token',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': data.length
      }
    };
    
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => resolve(JSON.parse(body).access_token));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function searchFlights(token, origin, dest, date, adults = 2) {
  return new Promise((resolve, reject) => {
    const path = `/v2/shopping/flight-offers?originLocationCode=${origin}&destinationLocationCode=${dest}&departureDate=${date}&adults=${adults}&max=5&currencyCode=EUR`;
    const options = {
      hostname: 'test.api.amadeus.com',
      path: path,
      method: 'GET',
      headers: { 'Authorization': `Bearer ${token}` }
    };
    
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          resolve({ data: [] });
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

async function searchAllDates() {
  const token = await getToken();
  const results = [];
  
  let currentMonday = getNextMonday(new Date('2025-06-08'));
  
  for (let week = 0; week < 4; week++) {
    const outboundDate = formatDate(currentMonday);
    const returnDate = formatDate(new Date(currentMonday.getTime() + 4 * 24 * 60 * 60 * 1000));
    
    console.log(`Searching week ${week + 1}: ${outboundDate} to ${returnDate}`);
    
    let cheapest = null;
    
    for (const airport of AIRPORTS) {
      const outbound = await searchFlights(token, airport.code, 'YYC', outboundDate);
      const returnFlight = await searchFlights(token, 'YVR', airport.code, returnDate);
      
      if (outbound.data && outbound.data[0] && returnFlight.data && returnFlight.data[0]) {
        const outPrice = parseFloat(outbound.data[0].price.total);
        const retPrice = parseFloat(returnFlight.data[0].price.total);
        const total = outPrice + retPrice;
        
        const outSegment = outbound.data[0].itineraries[0].segments[0];
        const retSegment = returnFlight.data[0].itineraries[0].segments[0];
        
        // Get layover info
        const outLayovers = outbound.data[0].itineraries[0].segments.length > 1 ? 
          outbound.data[0].itineraries[0].segments.slice(1).map(s => s.departure.iataCode).join(', ') : 'Direct';
        const retLayovers = returnFlight.data[0].itineraries[0].segments.length > 1 ? 
          returnFlight.data[0].itineraries[0].segments.slice(1).map(s => s.departure.iataCode).join(', ') : 'Direct';

        if (!cheapest || total < cheapest.total) {
          cheapest = {
            week: week + 1,
            origin: airport.code,
            outboundDate,
            returnDate,
            outFlight: `${outSegment.carrierCode}${outSegment.number}`,
            retFlight: `${retSegment.carrierCode}${retSegment.number}`,
            outLayovers,
            retLayovers,
            total,
            dataSource: 'Amadeus Test API'
          };
        }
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
  <title>Flight Search - Netherlands to Calgary</title>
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
      background: #007bff; 
      color: white; 
      font-weight: bold;
    }
    tr:hover { background: #f9f9f9; }
    .price { font-weight: bold; color: #28a745; }
    .loading { color: #666; font-style: italic; }
    .info { 
      background: #e7f3ff; 
      padding: 15px; 
      border-radius: 4px; 
      margin-bottom: 20px;
      border-left: 4px solid #007bff;
    }
  </style>
</head>
<body>
  <h1>✈️ Flight Search: Netherlands → Calgary</h1>
  <div class="info">
    <strong>Search Parameters:</strong><br>
    • Departure: Mondays starting June 8, 2025 (4 weeks)<br>
    • Return: Following Friday (4 days later)<br>
    • Airports: Amsterdam, Rotterdam, Brussels, Düsseldorf<br>
    • Passengers: 2 adults<br><br>
    <strong>⚠️ Important:</strong> This uses Amadeus TEST API data. Prices are estimates only. 
    Always verify actual prices on airline websites or booking platforms before purchasing.
  </div>
  <button onclick="searchFlights()" id="searchBtn">Search Flights</button>
  <div id="results"></div>
  
  <script>
    async function searchFlights() {
      const btn = document.getElementById('searchBtn');
      const resultsDiv = document.getElementById('results');
      
      btn.disabled = true;
      btn.textContent = 'Searching...';
      resultsDiv.innerHTML = '<p class="loading">Searching flights across 4 weeks and 4 airports... This may take a minute.</p>';
      
      try {
        const response = await fetch('/search');
        const data = await response.json();
        
        if (data.length === 0) {
          resultsDiv.innerHTML = '<p>No flights found.</p>';
          return;
        }
        
        let html = '<div style="margin-bottom: 15px; padding: 10px; background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 4px;">';
        html += '<strong>⚠️ Data Source:</strong> Amadeus Test API - ';
        html += '<a href="https://developers.amadeus.com/" target="_blank">https://developers.amadeus.com/</a><br>';
        html += '<strong>Note:</strong> These are test environment prices and may not reflect actual booking prices. ';
        html += 'Always verify on airline websites or booking platforms.';
        html += '</div>';
        
        html += '<table><thead><tr>';
        html += '<th>Week</th><th>Origin</th><th>Departure</th><th>Return</th>';
        html += '<th>Outbound Flight</th><th>Outbound Stops</th>';
        html += '<th>Return Flight</th><th>Return Stops</th><th>Total Price</th>';
        html += '</tr></thead><tbody>';
        
        data.forEach(flight => {
          html += '<tr>';
          html += \`<td>\${flight.week}</td>\`;
          html += \`<td>\${flight.origin}</td>\`;
          html += \`<td>\${flight.outboundDate}</td>\`;
          html += \`<td>\${flight.returnDate}</td>\`;
          html += \`<td>\${flight.outFlight}</td>\`;
          html += \`<td>\${flight.outLayovers}</td>\`;
          html += \`<td>\${flight.retFlight}</td>\`;
          html += \`<td>\${flight.retLayovers}</td>\`;
          html += \`<td class="price">€\${flight.total.toFixed(2)}</td>\`;
          html += '</tr>';
        });
        
        html += '</tbody></table>';
        resultsDiv.innerHTML = html;
      } catch (error) {
        resultsDiv.innerHTML = '<p style="color: red;">Error: ' + error.message + '</p>';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Search Flights';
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
      res.end(JSON.stringify({ error: error.message }));
    }
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Server running at http://localhost:${PORT}`);
  console.log('Open your browser and click "Search Flights"\n');
});
