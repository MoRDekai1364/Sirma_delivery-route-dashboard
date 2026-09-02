import os
import sys
import tempfile
import shutil
import logging
import urllib.request
import csv
from datetime import datetime

SOURCE_DIR = os.path.dirname(os.path.abspath(__file__))
TEMP_LOG = os.path.join(tempfile.gettempdir(), f"fetch_settlements_{datetime.now().strftime('%Y%m%d_%H%M%S')}.log")

logger = logging.getLogger("fetch_settlements")
logger.setLevel(logging.DEBUG)
file_handler = logging.FileHandler(TEMP_LOG, encoding="utf-8")
file_handler.setFormatter(logging.Formatter("%(asctime)s [%(levelname)s] %(message)s", datefmt="%Y-%m-%d %H:%M:%S"))
logger.addHandler(file_handler)
console_handler = logging.StreamHandler(sys.stdout)
console_handler.setFormatter(logging.Formatter("%(message)s"))
console_handler.setLevel(logging.INFO)
logger.addHandler(console_handler)

def print_progress(percent, prefix=""):
    bar_len = 30
    filled = int(bar_len * percent // 100)
    bar = "#" * filled + "." * (bar_len - filled)
    sys.stdout.write(f"\r{prefix}[{bar}] {percent}%   ")
    sys.stdout.flush()

def finalize_log():
    logs_dir = os.path.join(SOURCE_DIR, "logs")
    os.makedirs(logs_dir, exist_ok=True)
    dest = os.path.join(logs_dir, os.path.basename(TEMP_LOG))
    shutil.copy2(TEMP_LOG, dest)
    logger.info(f"\nLog copied to: {dest}")
    open_log = input("Do you want to open the log file? (y/n): ").strip().lower()
    if open_log == 'y':
        os.startfile(dest)

def fetch_data(url, desc):
    logger.info(f"Downloading {desc}...")
    req = urllib.request.Request(url)
    with urllib.request.urlopen(req) as response:
        content = response.read().decode('utf-8')
    print_progress(100, f"{desc} ")
    print()
    return content

def main():
    try:
        logger.info(f"Source directory: {SOURCE_DIR}")
        logger.info(f"Temporary log: {TEMP_LOG}")
        
        loc_csv = fetch_data("https://raw.githubusercontent.com/yurukov/Bulgaria-geocoding/master/settlements_loc.csv", "settlements_loc.csv")
        pop_csv = fetch_data("https://raw.githubusercontent.com/yurukov/Bulgaria-geocoding/master/settlements.csv", "settlements.csv")
        
        logger.info("Processing data...")
        print_progress(10, "Processing ")
        
        pop_dict = {}
        pop_reader = csv.reader(pop_csv.splitlines())
        next(pop_reader, None)
        for row in pop_reader:
            if len(row) >= 6:
                ekatte = row[0].strip()
                name_en = row[3].strip()
                try:
                    pop = int(row[5].strip())
                except ValueError:
                    pop = 0
                pop_dict[ekatte] = {"pop": pop, "name_en": name_en}
                
        print_progress(40, "Processing ")
                
        settlements = []
        loc_reader = csv.reader(loc_csv.splitlines())
        next(loc_reader, None)
        for row in loc_reader:
            if len(row) >= 8:
                ekatte = row[0].strip()
                geo = row[7].strip()
                
                if geo.lower() == "n/a" or not geo:
                    continue
                    
                lat_lon = geo.split(',')
                if len(lat_lon) != 2:
                    continue
                    
                try:
                    lat = float(lat_lon[0].strip())
                    lon = float(lat_lon[1].strip())
                except ValueError:
                    continue
                
                name_en = pop_dict.get(ekatte, {}).get("name_en", "")
                if not name_en:
                    name_en = row[5].strip()
                    
                pop = pop_dict.get(ekatte, {}).get("pop", 0)
                
                settlements.append({"name": name_en, "lat": lat, "lon": lon, "pop": pop})
                
        print_progress(70, "Processing ")
        
        settlements.sort(key=lambda x: x["pop"], reverse=True)
        
        output_file = os.path.join(SOURCE_DIR, "settlements_output.txt")
        with open(output_file, "w", encoding="utf-8") as f:
            for s in settlements:
                f.write(f'{{ name: "{s["name"]}", lat: {s["lat"]}, lon: {s["lon"]} }},\n')
                
        print_progress(100, "Processing ")
        print()
        
        logger.info(f"Successfully wrote {len(settlements)} settlements to {output_file}")
        
    except Exception as e:
        logger.error(f"Execution failed: {e}")
    finally:
        finalize_log()

if __name__ == "__main__":
    main()