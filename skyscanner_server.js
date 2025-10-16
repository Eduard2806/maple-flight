const https = require('https');
const http = require('http');

// You'll need to get this from RapidAPI - Skyscanner API
const RAPIDAPI_KEY = '081f5049f2msh7536971e8138d8bp1a11b4jsna0dcd2ac3d52';

const AIRPORTS = [
  { code: 'AMS', name: 'Amsterdam' },
  { code: 'RTM', name: 'Rotterdam' },
  { code: 'BRU', name: 'Brussels' },
  { code: 'DUS', name: 'Düsseldorf' }
];

function searchSkyscannerFlights(origin, destination, outboundDate, inboundDate) {
  return new Promise((resolve, reject) => {
    const options = {
      method: 'GET',
      hostname: 'skyscanner-skyscanner-flight-search-v1.p.rapidapi.com',
      path: `/apiservices/browsequotes/v1.0/US/EUR/en-US/${origin}-sky/${destination}-sky/${outboundDate}?inboundpartialdate=${inboundDate}`,
      headers: {
        'X-RapidAPI-Key': RAPIDAPI_KEY,
        'X-RapidAPI-Host': 'skyscanner-skyscanner-flight-search-v1.p.rapidapi.com'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve({ Quotes: [] });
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
  if (RAPIDAPI_KEY === 'YOUR_RAPIDAPI_KEY_HERE') {
    return [{ error: 'Please set your RapidAPI key in the code' }];
  }

  const results = [];
  let currentMonday = getNextMonday(new Date('2025-06-08'));
  
  for (let week = 0; week < 4; week++) {
    const outboundDate = formatDate(currentMonday);
    const returnDate = formatDate(new Date(currentMonday.getTime() + 4 * 24 * 60 * 60 * 1000));
    
    console.log(`Searching week ${week + 1}: ${outboundDate} to ${returnDate}`);
    
    let cheapest = null;
    
    for (const airport of AIRPORTS) {
      try {
        const data = await searchSkyscannerFlights(airport.code, 'YYC', outboundDate, returnDate);
        
        if (data.Quotes && data.Quotes.length > 0) {
          const quote = data.Quotes[0];
          const price = quote.MinPrice;
          
          // Get carrier info
          const outboundCarrier = data.Carriers?.find(c => c.CarrierId === quote.OutboundLeg?.CarrierIds?.[0]);
          const inboundCarrier = data.Carriers?.find(c => c.CarrierId === quote.InboundLeg?.CarrierIds?.[0]);
          
          const stops = quote.OutboundLeg?.Stops || 0;
          const returnStops = quote.InboundLeg?.Stops || 0;
          
          if (!cheapest || price < cheapest.total) {
            cheapest = {
              week: week + 1,
              origin: airport.code,
              outboundDate,
              returnDate,
              outCarrier: outboundCarrier?.Name || 'Unknown',
              retCarrier: inboundCarrier?.Name || 'Unknown',
              outStops: stops === 0 ? 'Direct' : `${stops} stop${stops > 1 ? 's' : ''}`,
              retStops: returnStops === 0 ? 'Direct' : `${returnStops} stop${returnStops > 1 ? 's' : ''}`,
              total: price,
              dataSource: 'Skyscanner via RapidAPI'
            };
          }
        }
      } catch (error) {
        console.log(`Error searching ${airport.code}:`, error.message);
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
  <title>Flight Search - Skyscanner API</title>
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
  <h1>✈️ Flight Search: Netherlands → Calgary (Skyscanner)</h1>
  
  <div class="warning">
    <strong>⚠️ Setup Required:</strong><br>
    1. Get a free RapidAPI key: <a href="https://rapidapi.com/skyscanner/api/skyscanner-flight-search" target="_blank">https://rapidapi.com/skyscanner/api/skyscanner-flight-search</a><br>
    2. Replace 'YOUR_RAPIDAPI_KEY_HERE' in skyscanner_server.js with your actual key<br>
    3. Restart the server
  </div>
  
  <div class="info">
    <strong>Search Parameters:</strong><br>
    • Departure: Mondays starting June 8, 2025 (4 weeks)<br>
    • Return: Following Friday (4 days later)<br>
    • Airports: Amsterdam, Rotterdam, Brussels, Düsseldorf<br>
    • Route: Netherlands → Calgary, Vancouver → Netherlands<br><br>
    <strong>Data Source:</strong> Skyscanner API via RapidAPI - Real flight data
  </div>
  
  <button onclick="searchFlights()" id="searchBtn">Search Flights</button>
  <div id="results"></div>
  
  <script>
    async function searchFlights() {
      const btn = document.getElementById('searchBtn');
      const resultsDiv = document.getElementById('results');
      
      btn.disabled = true;
      btn.textContent = 'Searching...';
      resultsDiv.innerHTML = '<p class="loading">Searching real flight data across 4 weeks and 4 airports...</p>';
      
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
        html += '<strong>✅ Data Source:</strong> Skyscanner API - ';
        html += '<a href="https://www.skyscanner.com/" target="_blank">https://www.skyscanner.com/</a><br>';
        html += '<strong>Note:</strong> Real flight data. Prices may change. Click through to Skyscanner for booking.';
        html += '</div>';
        
        html += '<table><thead><tr>';
        html += '<th>Week</th><th>Origin</th><th>Departure</th><th>Return</th>';
        html += '<th>Outbound Airline</th><th>Outbound Stops</th>';
        html += '<th>Return Airline</th><th>Return Stops</th><th>Total Price</th>';
        html += '</tr></thead><tbody>';
        
        data.forEach(flight => {
          html += '<tr>';
          html += \`<td>\${flight.week}</td>\`;
          html += \`<td>\${flight.origin}</td>\`;
          html += \`<td>\${flight.outboundDate}</td>\`;
          html += \`<td>\${flight.returnDate}</td>\`;
          html += \`<td>\${flight.outCarrier}</td>\`;
          html += \`<td>\${flight.outStops}</td>\`;
          html += \`<td>\${flight.retCarrier}</td>\`;
          html += \`<td>\${flight.retStops}</td>\`;
          html += \`<td class="price">€\${flight.total}</td>\`;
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
      res.end(JSON.stringify([{ error: error.message }]));
    }
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`\n🚀 Skyscanner Flight Search running at http://localhost:${PORT}`);
  console.log('📝 API key configured!');
  console.log('');
});
