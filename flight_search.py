import os
import requests
from datetime import datetime, timedelta

class FlightSearcher:
    def __init__(self, api_key, api_secret):
        self.api_key = api_key
        self.api_secret = api_secret
        self.token = None
        self.base_url = "https://test.api.amadeus.com/v2"
    
    def get_token(self):
        url = "https://test.api.amadeus.com/v1/security/oauth2/token"
        data = {
            "grant_type": "client_credentials",
            "client_id": self.api_key,
            "client_secret": self.api_secret
        }
        response = requests.post(url, data=data)
        self.token = response.json()["access_token"]
    
    def search_flights(self, origin, destination, date, adults=2):
        if not self.token:
            self.get_token()
        
        url = f"{self.base_url}/shopping/flight-offers"
        headers = {"Authorization": f"Bearer {self.token}"}
        params = {
            "originLocationCode": origin,
            "destinationLocationCode": destination,
            "departureDate": date,
            "adults": adults,
            "max": 5
        }
        
        response = requests.get(url, headers=headers, params=params)
        return response.json()
    
    def search_multi_city(self, outbound_origin, outbound_dest, return_origin, return_dest, 
                          outbound_date, return_date, adults=2):
        if not self.token:
            self.get_token()
        
        url = f"{self.base_url}/shopping/flight-offers"
        headers = {"Authorization": f"Bearer {self.token}"}
        
        # Search outbound and return separately, then combine
        outbound = self.search_flights(outbound_origin, outbound_dest, outbound_date, adults)
        return_flight = self.search_flights(return_origin, return_dest, return_date, adults)
        
        return {"outbound": outbound, "return": return_flight}

def main():
    # Get API credentials from environment
    api_key = os.getenv("AMADEUS_API_KEY")
    api_secret = os.getenv("AMADEUS_API_SECRET")
    
    if not api_key or not api_secret:
        print("Set AMADEUS_API_KEY and AMADEUS_API_SECRET environment variables")
        print("Get free API key at: https://developers.amadeus.com/register")
        return
    
    searcher = FlightSearcher(api_key, api_secret)
    
    # Nearby airports
    origins = ["AMS", "RTM", "BRU", "DUS"]  # Amsterdam, Rotterdam, Brussels, Düsseldorf
    
    # Example: 3 weeks from now
    outbound_date = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d")
    return_date = (datetime.now() + timedelta(days=51)).strftime("%Y-%m-%d")
    
    print(f"Searching flights for {outbound_date} to {return_date}\n")
    
    best_price = float('inf')
    best_route = None
    
    for origin in origins:
        print(f"Checking from {origin}...")
        try:
            results = searcher.search_multi_city(
                origin, "YYC",  # Calgary
                "YVR", origin,  # Vancouver back to origin
                outbound_date, return_date
            )
            
            # Parse cheapest options
            if results.get("outbound", {}).get("data"):
                out_price = float(results["outbound"]["data"][0]["price"]["total"])
                ret_price = float(results["return"]["data"][0]["price"]["total"]) if results.get("return", {}).get("data") else 0
                total = out_price + ret_price
                
                if total < best_price:
                    best_price = total
                    best_route = {
                        "origin": origin,
                        "outbound": results["outbound"]["data"][0],
                        "return": results["return"]["data"][0] if results.get("return", {}).get("data") else None
                    }
                
                print(f"  Found: €{total:.2f}")
        except Exception as e:
            print(f"  Error: {e}")
    
    if best_route:
        print(f"\n🎯 Best option from {best_route['origin']}: €{best_price:.2f}")

if __name__ == "__main__":
    main()
