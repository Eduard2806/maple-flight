#!/bin/bash

API_KEY="AQQ0hOptq6vwjCH2MrQ9Tdhn0orY8Krn"
API_SECRET="q0sqftyAf7u7nXkv"

# Get access token
echo "Getting access token..."
TOKEN_RESPONSE=$(curl -s -X POST "https://test.api.amadeus.com/v1/security/oauth2/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&client_id=$API_KEY&client_secret=$API_SECRET")

TOKEN=$(echo $TOKEN_RESPONSE | sed -n 's/.*"access_token": *"\([^"]*\)".*/\1/p')

if [ -z "$TOKEN" ]; then
  echo "Failed to get token"
  echo $TOKEN_RESPONSE
  exit 1
fi

echo "Token obtained!"
echo ""

# Calculate dates (30 days from now, return 21 days later)
OUTBOUND_DATE="2025-11-15"
RETURN_DATE="2025-12-06"

echo "Searching flights for $OUTBOUND_DATE to $RETURN_DATE"
echo ""

AIRPORTS=("AMS" "RTM" "BRU" "DUS")
AIRPORT_NAMES=("Amsterdam" "Rotterdam" "Brussels" "Düsseldorf")

for i in "${!AIRPORTS[@]}"; do
  ORIGIN="${AIRPORTS[$i]}"
  NAME="${AIRPORT_NAMES[$i]}"
  
  echo "Checking from $NAME ($ORIGIN)..."
  
  # Search outbound
  OUTBOUND=$(curl -s "https://test.api.amadeus.com/v2/shopping/flight-offers?originLocationCode=$ORIGIN&destinationLocationCode=YYC&departureDate=$OUTBOUND_DATE&adults=2&max=1" \
    -H "Authorization: Bearer $TOKEN")
  
  # Search return
  RETURN=$(curl -s "https://test.api.amadeus.com/v2/shopping/flight-offers?originLocationCode=YVR&destinationLocationCode=$ORIGIN&departureDate=$RETURN_DATE&adults=2&max=1" \
    -H "Authorization: Bearer $TOKEN")
  
  # Extract prices
  OUT_PRICE=$(echo $OUTBOUND | grep -o '"grandTotal":"[^"]*' | head -1 | cut -d'"' -f4)
  RET_PRICE=$(echo $RETURN | grep -o '"grandTotal":"[^"]*' | head -1 | cut -d'"' -f4)
  
  if [ ! -z "$OUT_PRICE" ] && [ ! -z "$RET_PRICE" ]; then
    TOTAL=$(echo "$OUT_PRICE + $RET_PRICE" | bc)
    echo "  Outbound: €$OUT_PRICE | Return: €$RET_PRICE | Total: €$TOTAL"
  else
    echo "  No flights found"
  fi
  echo ""
done
