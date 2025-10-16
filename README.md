# Flight Search App - Netherlands to Calgary/Vancouver

Searches for the best flight prices from airports near The Hague to Calgary (return from Vancouver).

## Setup

1. **Get Amadeus API credentials** (free tier):
   - Register at https://developers.amadeus.com/register
   - Create an app to get API Key and Secret

2. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Set environment variables**:
   ```bash
   export AMADEUS_API_KEY="your_key_here"
   export AMADEUS_API_SECRET="your_secret_here"
   ```

4. **Run**:
   ```bash
   python flight_search.py
   ```

## Airports Checked

- AMS (Amsterdam Schiphol) - 50km from The Hague
- RTM (Rotterdam The Hague Airport) - 15km from The Hague
- BRU (Brussels Airport) - 150km from The Hague
- DUS (Düsseldorf Airport) - 220km from The Hague

## Customization

Edit dates in `flight_search.py`:
```python
outbound_date = "2025-11-15"  # Your departure date
return_date = "2025-12-06"    # Your return date (3 weeks later)
```
