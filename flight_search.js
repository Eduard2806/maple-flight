const https = require('https');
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
    const path = `/v2/shopping/flight-offers?originLocationCode=${origin}&destinationLocationCode=${dest}&departureDate=${date}&adults=${adults}&max=10&currencyCode=EUR`;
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

function extractFlightInfo(offer) {
  const firstSegment = offer.itineraries[0].segments[0];
  const airline = firstSegment.carrierCode;
  const flightNumber = `${airline}${firstSegment.number}`;
  const price = parseFloat(offer.price.total);
  
  return { airline, flightNumber, price };
}

async function main() {
  const outboundDate = '2025-11-15';
  const returnDate = '2025-12-06';
  
  console.log('Getting access token...');
  const token = await getToken();
  console.log('Token obtained!\n');
  
  const results = [];
  const timestamp = new Date().toLocaleString();
  
  for (const airport of AIRPORTS) {
    console.log(`Searching from ${airport.name} (${airport.code})...`);
    
    const outbound = await searchFlights(token, airport.code, 'YYC', outboundDate);
    const returnFlight = await searchFlights(token, 'YVR', airport.code, returnDate);
    
    if (outbound.data && returnFlight.data) {
      for (let i = 0; i < Math.min(10, outbound.data.length); i++) {
        for (let j = 0; j < Math.min(10, returnFlight.data.length); j++) {
          const out = extractFlightInfo(outbound.data[i]);
          const ret = extractFlightInfo(returnFlight.data[j]);
          const total = out.price + ret.price;
          
          results.push({
            origin: airport.code,
            outFlight: out.flightNumber,
            outAirline: out.airline,
            retFlight: ret.flightNumber,
            retAirline: ret.airline,
            total: total,
            timestamp: timestamp
          });
        }
      }
    }
  }
  
  results.sort((a, b) => a.total - b.total);
  const top10 = results.slice(0, 10);
  
  // Load existing results
  let allResults = [];
  if (fs.existsSync('results.json')) {
    allResults = JSON.parse(fs.readFileSync('results.json', 'utf8'));
  }
  
  // Add new column
  allResults.push({ timestamp, flights: top10 });
  fs.writeFileSync('results.json', JSON.stringify(allResults, null, 2));
  
  // Display table
  console.log('\n' + '='.repeat(120));
  console.log('TOP 10 CHEAPEST FLIGHTS (sorted by price)');
  console.log('='.repeat(120));
  console.log('Rank | Origin | Outbound Flight | Return Flight   | Total Price | Search Time');
  console.log('-'.repeat(120));
  
  top10.forEach((r, i) => {
    console.log(`${(i+1).toString().padStart(4)} | ${r.origin.padEnd(6)} | ${r.outFlight.padEnd(15)} | ${r.retFlight.padEnd(15)} | €${r.total.toFixed(2).padStart(10)} | ${r.timestamp}`);
  });
  
  console.log('='.repeat(120));
  console.log(`\nResults saved to results.json (${allResults.length} search${allResults.length > 1 ? 'es' : ''})`);
}

main().catch(console.error);
