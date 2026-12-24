from tools.tavily_tool import tavily_search
from tools.flight_tool import search_flights
from backend import run_travel_agent
res = run_travel_agent("best hotel in india")
print(res)