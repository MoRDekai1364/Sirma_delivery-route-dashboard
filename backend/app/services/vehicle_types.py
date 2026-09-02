VEHICLE_CHARACTERISTICS = {
    "tir": {
        "label": "TIR",
        "speed_multiplier": 0.6,
        "turn_penalty_weight": 4.0,
        "capacity_min_kg": 10000.0,
        "capacity_max_kg": 24000.0,
        "default_capacity_kg": 22000.0,
    },
    "large_van": {
        "label": "Medium/Large Van",
        "speed_multiplier": 0.9,
        "turn_penalty_weight": 1.2,
        "capacity_min_kg": 750.0,
        "capacity_max_kg": 1500.0,
        "default_capacity_kg": 1200.0,
    },
    "small_van": {
        "label": "Small Van",
        "speed_multiplier": 1.0,
        "turn_penalty_weight": 1.0,
        "capacity_min_kg": 500.0,
        "capacity_max_kg": 750.0,
        "default_capacity_kg": 650.0,
    },
    "small_car": {
        "label": "Small Car",
        "speed_multiplier": 1.4,
        "turn_penalty_weight": 0.2,
        "capacity_min_kg": 50.0,
        "capacity_max_kg": 300.0,
        "default_capacity_kg": 200.0,
    },
}


def clamp_capacity(vehicle_type, capacity):
    spec = VEHICLE_CHARACTERISTICS.get(vehicle_type, VEHICLE_CHARACTERISTICS["small_van"])
    return max(spec["capacity_min_kg"], min(spec["capacity_max_kg"], capacity))


def default_capacity(vehicle_type):
    spec = VEHICLE_CHARACTERISTICS.get(vehicle_type, VEHICLE_CHARACTERISTICS["small_van"])
    return spec["default_capacity_kg"]