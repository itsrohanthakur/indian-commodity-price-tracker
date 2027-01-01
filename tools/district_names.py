"""Feed district names that differ from the names in the map data.

Only names that can't be matched by ignoring case, spaces and punctuation are listed.
A district newer than the map data points to the district it was carved out of.
"""

NAMES = {
    "AN": {"Nicobar": "Nicobars"},
    "AP": {
        "Alluri Sitharama Raju": "Visakhapatnam", "Anakapally": "Visakhapatnam", "Ananthapuramu": "Anantapur",
        "Annamayya": "Y.S.R. Kadapa", "Bapatla": "Guntur", "Chittor": "Chittoor",
        "Dr.B.R.A.Konaseema": "East Godavari", "Eluru": "West Godavari", "Kakinada": "East Godavari",
        "Markapuram": "Prakasam", "NTR": "Krishna", "Nandyal": "Kurnool", "Palnadu": "Guntur",
        "Parvathipuram Manyam": "Vizianagaram", "Polavaram": "East Godavari", "SPSR Nellore": "S.P.S. Nellore",
        "Sri Sathya Sai": "Anantapur", "Tirupathi": "Chittoor", "Vijayanagaram": "Vizianagaram",
    },
    "AR": {"Kurung Kummey": "Kurung Kumey", "Papum Pore": "Papum Pare"},
    "AS": {"Mangaldoi": "Darrang", "North Cachar Hills": "Dima Hasao", "Sibsagar": "Sivasagar", "Sribhumi": "Karimganj"},
    "BR": {
        "Chhapra": "Saran", "East Champaran/ Motihari": "East Champaran", "Gopalgang": "Gopalganj",
        "Kaimur/Bhabhua": "Kaimur", "Kaithar": "Katihar", "Luckeesarai": "Lakhisarai", "Munghair": "Munger",
        "Purnea": "Purnia", "West Chambaran": "West Champaran",
    },
    "CG": {
        "Bemetara": "Bametara", "Dantewada": "Dakshin Bastar Dantewada", "Gariyaband": "Gariaband", "Jagdalpur": "Bastar",
        "Janjgir": "Janjgir Champa", "Kabirdham": "Kabeerdham", "Kanker": "Uttar Bastar Kanker",
        "Kawardha": "Kabeerdham", "Koria": "Koriya", "North Bastar": "Uttar Bastar Kanker",
    },
    "DN": {"Dadra & Nagar Haveli": "Dadra and Nagar Haveli", "Silvassa": "Dadra and Nagar Haveli"},
    "GJ": {
        "Banaskanth": "Banaskantha", "Junagarh": "Junagadh", "Kachchh": "Kutch", "Panchmahals": "Panchmahal",
        "The Dangs": "Dang", "Vadodara(Baroda)": "Vadodara",
    },
    "HP": {
        "Kangra (At Dharmashala)": "Kangra", "Kinnaur (At Kalpa)": "Kinnaur", "Lahul & Spiti": "Lahaul and Spiti",
        "Sirmore": "Sirmaur",
    },
    "HR": {
        "Gurgaon": "Gurugram", "Hissar": "Hisar", "Jhajar": "Jhajjar", "Mahendragarh-Narnaul": "Mahendragarh",
        "Mewat": "Nuh",
    },
    "JH": {
        "Deogarh": "Deoghar", "Sahebgang": "Sahibganj", "Saraikela(Kharsanwa)": "Saraikela-Kharsawan",
        "West Singbhum": "West Singhbhum",
    },
    "JK": {"Poonch": "Punch", "Shopian": "Shopiyan"},
    "KA": {
        "Bagalkot": "Bagalkote", "Bellary": "Ballari", "Bengaluru": "Bengaluru Urban", "Bengaluru South": "Ramanagara",
        "Chamarajanagar": "Chamarajanagara", "Chikkaballapur": "Chikkaballapura", "Davangere": "Davanagere",
        "Ramanagar": "Ramanagara", "Vijayanagara": "Ballari",
    },
    "KL": {
        "Alleppey": "Alappuzha", "Calicut": "Kozhikode", "Kasargod": "Kasaragod", "Kozhikode(Calicut)": "Kozhikode",
        "Palakad": "Palakkad", "Thirssur": "Thrissur",
    },
    "MH": {
        "Ahilyanagar": "Ahmednagar", "Amarawati": "Amravati", "Bandra(E)": "Mumbai",
        "Chattrapati Sambhajinagar": "Aurangabad", "Dharashiv": "Osmanabad", "Gondiya": "Gondia", "Murum": "Osmanabad",
    },
    "ML": {"Nongpoh (R-Bhoi)": "Ribhoi"},
    "MP": {
        "Anupur": "Anuppur", "Badwani": "Barwani", "Maihar": "Satna", "Narmadapuram": "Hoshangabad", "Shehdol": "Shahdol",
        "Singroli": "Singrauli", "Umariya": "Umaria",
    },
    "MZ": {"Lungli": "Lunglei"},
    "NL": {"Tsemenyu": "Kohima"},
    "OD": {
        "Berhampur": "Ganjam", "Bhubaneswar": "Khordha", "Bolangir": "Balangir", "Keonjhar": "Kendujhar",
        "Khurda": "Khordha", "Mayurbhanja": "Mayurbhanj", "Nowarangpur": "Nabarangapur", "Rourkela": "Sundargarh",
        "Sonepur": "Subarnapur", "Sundergarh": "Sundargarh",
    },
    "PB": {
        "Bhatinda": "Bathinda", "Fatehgarh": "Fatehgarh Sahib", "Ferozpur": "Ferozepur", "Mohali": "S.A.S. Nagar",
        "Muktsar": "Sri Muktsar Sahib", "Nawanshahr": "Shahid Bhagat Singh Nagar", "Ropar (Rupnagar)": "Rupnagar",
    },
    "PY": {"Pondicherry": "Puducherry"},
    "RJ": {
        "Anupgarh": "Ganganagar", "Balotra": "Barmer", "Beawar": "Ajmer", "Deedwana Kuchaman": "Nagaur",
        "Deeg": "Bharatpur", "Dudu": "Jaipur", "Gangapur City": "Sawai Madhopur", "Jaipur Rural": "Jaipur",
        "Jhafarapatan": "Jhalawar", "Jodhpur Rural": "Jodhpur", "Kekri": "Ajmer", "Khairthal Tijara": "Alwar",
        "Kotputli- Behror": "Jaipur", "Neem Ka Thana": "Sikar", "Phalodi": "Jodhpur", "Sanchore": "Jalore",
        "Shahpura": "Bhilwara", "Swai Madhopur": "Sawai Madhopur",
    },
    "SK": {
        "East": "East Sikkim", "North Sikkim (Mangan)": "North Sikkim", "South Sikkim (Namchi)": "South Sikkim",
        "West Sikkim (Gyalsing)": "West Sikkim",
    },
    "TG": {
        "Asifabad": "Komaram Bheem", "Bhupalapally": "Jayashankar Bhupalapally", "Hanumakonda": "Warangal Urban",
        "Mahbubnagar": "Mahabubnagar", "Rajanna Siricilla": "Rajanna Sircilla", "Warangal": "Warangal Rural",
    },
    "TN": {
        "Chengalpet": "Chengalpattu", "Kallakuruchi": "Kallakurichi", "Kannyiakumari": "Kanyakumari", "Mayiladuthurai": "Nagapattinam",
        "Nagercoil (Kannyiakumari)": "Kanyakumari", "The Nilgiris": "Nilgiris", "Thenkasi": "Tenkasi",
        "Thiruchirappalli": "Tiruchirappalli", "Thirunelveli": "Tirunelveli", "Thirupathur": "Tirupathur",
        "Thirupur": "Tiruppur", "Thiruppur": "Tiruppur", "Thiruvannamalai": "Tiruvannamalai",
        "Thiruvellore": "Thiruvallur", "Thoothukudi": "Thoothukkudi", "Tuticorin": "Thoothukkudi",
        "Sivagangai": "Sivaganga", "Tiruvarur": "Thiruvarur", "Villupuram": "Viluppuram",
    },
    "TR": {"Sepahijala": "Sipahijala", "West District": "West Tripura"},
    "UK": {
        "Chamoli (Gopeshwar)": "Chamoli", "Dehradoon": "Dehradun", "Garhwal (Pauri)": "Pauri Garhwal",
        "Haldwani": "Nainital", "Nanital": "Nainital",
    },
    "UP": {
        "Badaun": "Budaun", "Bhadohi(Sant Ravi Nagar)": "Bhadohi", "Bulandshahar": "Bulandshahr", "Chitrakut": "Chitrakoot",
        "Farukhabad": "Farrukhabad", "Gautam Budh Nagar": "Gautam Buddha Nagar", "Jalaun (Orai)": "Jalaun",
        "Kannuj": "Kannauj", "Kanpur": "Kanpur Nagar", "Khiri (Lakhimpur)": "Lakhimpur Kheri",
        "Lakhimpur": "Lakhimpur Kheri", "Mau(Maunathbhanjan)": "Mau", "Oraya": "Auraiya", "Pillibhit": "Pilibhit",
        "Raebarelli": "Rae Bareli", "Shravasti": "Shrawasti",
    },
    "WB": {
        "Burdwan": "Purba Bardhaman", "Medinipur(E)": "Purba Medinipur", "Medinipur(W)": "Paschim Medinipur",
        "Puruliya": "Purulia", "Sounth 24 Parganas": "South 24 Parganas",
    },
}
