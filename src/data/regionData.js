export const REGION_CONFIG = {
  id: 'manali-solang-atal',
  name: 'Manali – Solang – Atal Tunnel',
  shortName: 'Manali Corridor',
  state: 'Himachal Pradesh, India',
  center: [77.1892, 32.292], // [longitude, latitude]
  defaultZoom: 11.5,
  minZoom: 10,
  maxZoom: 14,
  bounds: [
    [77.06, 32.17], // Southwest [lng, lat]
    [77.3, 32.42]   // Northeast [lng, lat]
  ],
  pmtilesUrl: `${import.meta.env.BASE_URL}maps/manali-corridor.pmtiles`,
  mapPackSizeLabel: 'Offline Vector Pack (~45 KB)',
  defaultLocation: {
    lat: 32.2432,
    lng: 77.1892,
    accuracy: 50,
    source: 'region-default',
    timestamp: Date.now()
  }
};

export const EMERGENCY_NUMBERS = [
  { id: 'em-112', label: 'All-in-One Emergency', number: '112', note: 'Police, Fire & Rescue' },
  { id: 'em-108', label: 'Medical Ambulance', number: '108', note: '24/7 Emergency Medical' },
  { id: 'em-1077', label: 'District Disaster Helpline', number: '1077', note: 'Landslide & Road Closure' }
];

export const INITIAL_ROUTES = [
  {
    id: 'route-nh3-atal',
    name: 'Manali Town → Atal Tunnel South Portal',
    highway: 'NH-3 Corridor',
    condition: 'good',
    distanceKm: 25.4,
    altitudeRange: '2,050 m – 3,060 m',
    fuelStops: ['Aleo IndianOil (0 km)', 'Bahang HP Pump (7 km)'],
    riskZones: ['Dhundi bridge curves (watch for evening black ice)'],
    notes: 'Two-lane paved mountain highway. Usually cleared first after snowfall.',
    coordinates: [
      [77.1892, 32.2432],
      [77.1862, 32.262],
      [77.1785, 32.281],
      [77.1635, 32.3095],
      [77.145, 32.341],
      [77.1328, 32.3645]
    ]
  },
  {
    id: 'route-palchan-solang',
    name: 'Palchan → Solang Valley Spur',
    highway: 'Solang Approach Road',
    condition: 'moderate',
    distanceKm: 4.8,
    altitudeRange: '2,360 m – 2,560 m',
    fuelStops: ['Bahang HP Pump (4 km before Palchan)'],
    riskZones: ['Narrow hairpin bends near Solang Nallah', 'Heavy weekend congestion'],
    notes: 'Passable for all vehicles; carry chains during winter months.',
    coordinates: [
      [77.1635, 32.3095],
      [77.1605, 32.3135],
      [77.1585, 32.316],
      [77.153, 32.321]
    ]
  },
  {
    id: 'route-palchan-rohtang',
    name: 'Palchan → Marhi – Rohtang Pass Road',
    highway: 'Old Rohtang Mountain Road',
    condition: 'poor',
    distanceKm: 19.2,
    altitudeRange: '2,360 m – 3,978 m',
    fuelStops: ['None on pass road — refuel at Bahang'],
    riskZones: ['Rani Nallah active landslide zone', 'Steep drop-offs & snow patches'],
    notes: 'High-altitude pass with frequent landslides. Check Alerts tab before departing.',
    coordinates: [
      [77.1635, 32.3095],
      [77.185, 32.326],
      [77.198, 32.339],
      [77.211, 32.349],
      [77.2465, 32.3715]
    ]
  }
];

export const INITIAL_SERVICES = [
  {
    id: 'srv-fuel-aleo',
    name: 'Aleo IndianOil Fuel Station',
    category: 'fuel',
    location: 'Aleo, Left Bank Road, Manali',
    phone: '+919800000101',
    lat: 32.2385,
    lng: 77.1935
  },
  {
    id: 'srv-fuel-bahang',
    name: 'Bahang HP Petrol Pump',
    category: 'fuel',
    location: 'NH-3 Bahang (last fuel before tunnel)',
    phone: '+919800000102',
    lat: 32.281,
    lng: 77.1785
  },
  {
    id: 'srv-punc-rangri',
    name: 'Beas Valley Tyre & Puncture',
    category: 'puncture',
    location: 'Rangri Highway Market, Manali',
    phone: '+919800000103',
    lat: 32.226,
    lng: 77.1875
  },
  {
    id: 'srv-punc-palchan',
    name: 'Palchan Puncture & Snow-Chain Point',
    category: 'puncture',
    location: 'Palchan Junction, Solang Turn',
    phone: '+919800000104',
    lat: 32.3095,
    lng: 77.1635
  },
  {
    id: 'srv-mech-vashisht',
    name: 'Himalayan 4x4 & Bike Mechanic',
    category: 'mechanic',
    location: 'Vashisht Chowk, NH-3',
    phone: '+919800000105',
    lat: 32.2575,
    lng: 77.1885
  },
  {
    id: 'srv-mech-solang',
    name: 'Solang Nallah Roadside Garage',
    category: 'mechanic',
    location: 'Solang Parking Gate',
    phone: '+919800000106',
    lat: 32.316,
    lng: 77.1585
  },
  {
    id: 'srv-tow-manali',
    name: 'Kullu–Manali Winch & Tow Recovery',
    category: 'tow',
    location: 'Model Town Bypass, Manali',
    phone: '+919800000107',
    lat: 32.232,
    lng: 77.1905
  },
  {
    id: 'srv-tow-dhundi',
    name: 'Atal South Portal Recovery Van',
    category: 'tow',
    location: 'Dhundi Checkpost Staging Area',
    phone: '+919800000108',
    lat: 32.359,
    lng: 77.136
  },
  {
    id: 'srv-hosp-mission',
    name: 'Lady Willingdon (Mission) Hospital',
    category: 'hospital',
    location: 'Siyal Road, Manali',
    phone: '+919800000109',
    lat: 32.2448,
    lng: 77.1882
  },
  {
    id: 'srv-hosp-civil',
    name: 'Civil Hospital Manali',
    category: 'hospital',
    location: 'Mall Road East, Manali',
    phone: '+919800000110',
    lat: 32.2422,
    lng: 77.1865
  }
];

export const HAZARD_TYPES = [
  { id: 'landslide', label: 'Landslide', isDanger: true },
  { id: 'roadblock', label: 'Roadblock', isDanger: true },
  { id: 'bad_road', label: 'Bad Road', isDanger: false },
  { id: 'snow', label: 'Snow / Ice', isDanger: false },
  { id: 'accident', label: 'Accident', isDanger: true }
];

export function createInitialHazards() {
  const now = Date.now();
  const hour = 60 * 60 * 1000;

  return [
    {
      id: 'haz-rani-nallah',
      type: 'landslide',
      locationName: 'Rani Nallah Curve (Rohtang Road)',
      lat: 32.339,
      lng: 77.198,
      note: 'Loose boulders on uphill lane; single-lane passage only.',
      createdAt: now - 2 * hour,
      expiresAt: now + 34 * hour,
      confirms: 4,
      dismisses: 0,
      status: 'cached'
    },
    {
      id: 'haz-dhundi-snow',
      type: 'snow',
      locationName: 'Dhundi Bridge Approach',
      lat: 32.345,
      lng: 77.143,
      note: 'Slush and black ice on shaded bends. Drive in low gear.',
      createdAt: now - 5 * hour,
      expiresAt: now + 24 * hour,
      confirms: 3,
      dismisses: 0,
      status: 'cached'
    },
    {
      id: 'haz-solang-road',
      type: 'bad_road',
      locationName: 'Solang Nallah Bridge',
      lat: 32.3145,
      lng: 77.16,
      note: 'Deep potholes and water runoff across the deck.',
      createdAt: now - 8 * hour,
      expiresAt: now + 28 * hour,
      confirms: 2,
      dismisses: 0,
      status: 'cached'
    }
  ];
}
