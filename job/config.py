"""Which vegetables and states the job covers. Add a vegetable here first."""

# id, name, "is" or "are", and every name the feed uses for it with its feed ID.
# A new id also needs colours in web/src/colours.css, a drawing in web/src/app/slices.ts
# and an entry in CROPS in web/src/sw.js.
CROPS = [
    ("onion", "Onion", "is", {"Onion": 23}),
    ("tomato", "Tomato", "is", {"Tomato": 65}),
    ("potato", "Potato", "is", {"Potato": 24}),
    ("chilli", "Green chilli", "is", {"Green Chilli": 73}),
    ("brinjal", "Brinjal", "is", {"Brinjal": 32}),
    ("bhindi", "Bhindi", "is", {"Bhindi(Ladies Finger)": 71, "Ladies Finger": 127}),
    ("cabbage", "Cabbage", "is", {"Cabbage": 126}),
    ("cauliflower", "Cauliflower", "is", {"Cauliflower": 31}),
    ("carrot", "Carrot", "is", {"Carrot": 125}),
    ("beans", "Beans", "are", {"French Beans(Frasbean)": 249}),
    ("capsicum", "Capsicum", "is", {"Capsicum": 136}),
    ("garlic", "Garlic", "is", {"Garlic": 25}),
]

# Feed state ID: code used in public/map.json. The feed has no separate Ladakh.
STATES = {
    1: "AN", 2: "AP", 3: "AR", 4: "AS", 5: "BR", 6: "CH", 7: "CG", 8: "DN", 9: "DN",
    10: "GA", 11: "GJ", 12: "HR", 13: "HP", 14: "JK", 15: "JH", 16: "KA", 17: "KL",
    18: "LD", 19: "MP", 20: "MH", 21: "MN", 22: "ML", 23: "MZ", 24: "NL", 25: "DL",
    26: "OD", 27: "PY", 28: "PB", 29: "RJ", 30: "SK", 31: "TN", 32: "TG", 33: "TR",
    34: "UP", 35: "UK", 36: "WB",
}
