// Sample content for the landing page.
// Later this will come from the backend (route database, reviews table).

export const treks = [
  { slug: 'ebc', name: 'Everest Base Camp', region: 'Khumbu', days: 14, maxAlt: '5,364 m', level: 'Challenging', price: '1,35,000', image: '/images/ebc.jpg' },
  { slug: 'annapurna', name: 'Annapurna Circuit', region: 'Annapurna', days: 14, maxAlt: '5,416 m', level: 'Challenging', price: '1,10,000', image: '/images/annapurna.jpg' },
  { slug: 'gokyo', name: 'Gokyo Lakes', region: 'Khumbu', days: 12, maxAlt: '5,357 m', level: 'Challenging', price: '1,25,000', image: '/images/gokyo.jpg' },
  { slug: 'langtang', name: 'Langtang Valley', region: 'Langtang', days: 8, maxAlt: '4,773 m', level: 'Moderate', price: '58,000', image: '/images/gokyo.jpg' },
  { slug: 'manaslu', name: 'Manaslu Circuit', region: 'Gorkha', days: 15, maxAlt: '5,106 m', level: 'Challenging', price: '1,60,000', image: '/images/manaslu.jpg' },
  { slug: 'mustang', name: 'Upper Mustang', region: 'Mustang', days: 12, maxAlt: '4,200 m', level: 'Moderate', price: '1,90,000', image: '/images/mustang.jpg' },
]

export const steps = [
  {
    title: 'Generate a Compliant Itinerary',
    text: 'Enter your duration, budget and travel month. SubhaYatri builds a day-by-day plan from its verified route database, including permits, the licensed-guide requirement and fees by nationality.',
    points: ['Permits included', 'Daily cost breakdown', 'Altitude checked'],
    image: '/images/ebc.jpg',
    tone: 'light',
  },
  {
    title: 'Book a Licence-Verified Guide',
    text: 'Guide licences are extracted by OCR and approved by an administrator against TAAN and Department of Tourism records. Expired licences are suspended automatically.',
    points: ['OCR extraction', 'Manual approval', 'Expiry monitoring'],
    image: '/images/guide.jpg',
    tone: 'dark',
  },
  {
    title: 'Pay a Protected Advance',
    text: 'Your advance is paid through Khalti and held by the platform. It is released to the agency only after the trip is marked complete. Cancellation terms are shown before payment.',
    points: ['Khalti payment', 'Held until completion', 'Clear refund terms'],
    image: '/images/langtang.jpg',
    tone: 'mist',
  },
  {
    title: 'Trek With Live Monitoring',
    text: 'GPS check-ins, a shareable family link, altitude and weather alerts, and an SOS that is queued automatically when there is no signal.',
    points: ['Offline check-ins', 'Family link', 'Emergency SOS'],
    image: '/images/gokyo.jpg',
    tone: 'dark',
  },
]

export const plan = [
  { day: 1, place: 'Kathmandu – Lukla – Phakding', alt: 2610 },
  { day: 2, place: 'Namche Bazaar', alt: 3440 },
  { day: 3, place: 'Namche (acclimatisation)', alt: 3440 },
  { day: 4, place: 'Tengboche', alt: 3860 },
  { day: 5, place: 'Dingboche', alt: 4410, warning: 'Sleeping altitude rises 550 m above 3,000 m. Add a rest day.' },
]

export const reviews = [
  { name: 'Lena M.', country: 'Germany', route: 'Gokyo Lakes', month: 'Oct 2026', text: 'Our guide turned us around at Machhermo when my friend felt unwell. The altitude alert had already flagged that day as too steep.' },
  { name: 'Aarav K.', country: 'Nepal', route: 'Langtang Valley', month: 'Sep 2026', text: 'Comparing three agency quotes in one place saved me a week of phone calls. The advance was released only after we returned.' },
  { name: 'Wei Chen', country: 'China', route: 'Annapurna Circuit', month: 'Nov 2026', text: 'The chat translated everything between me and the agency. Every change to the plan was saved in writing.' },
  { name: 'Sophie R.', country: 'France', route: 'Everest Base Camp', month: 'Oct 2026', text: 'My parents followed the live link every evening. Knowing the guide was verified made the decision easy.' },
  { name: 'James O.', country: 'United Kingdom', route: 'Manaslu Circuit', month: 'Apr 2026', text: 'Permits, fees and the guide requirement were all in the itinerary. No surprises at the checkpoint.' },
  { name: 'Priya S.', country: 'India', route: 'Upper Mustang', month: 'May 2026', text: 'The Trust Score matched our experience exactly. Punctual, honest pricing and very safety-minded.' },
]

// Agency tour packages that involve no trekking
export const packages = [
  {
    name: 'Muktinath Yatra',
    duration: '4 Days 3 Nights',
    route: 'Pokhara · Jomsom · Muktinath',
    type: 'Pilgrimage',
    agency: 'Himalayan Path Travels',
    includes: ['Pokhara–Jomsom flight', 'Jeep to Ranipauwa', 'Hotels and meals', 'Temple guide'],
    price: '38,500',
    image: '/images/muktinath.jpg',
  },
  {
    name: 'Chitwan Jungle Safari',
    duration: '3 Days 2 Nights',
    route: 'Sauraha, Chitwan',
    type: 'Wildlife',
    agency: 'Terai Wild Tours',
    includes: ['Jeep safari', 'Canoe ride', 'Tharu cultural show'],
    price: '16,900',
    image: '/images/chitwan.jpg',
  },
  {
    name: 'Pokhara Lakeside Escape',
    duration: '3 Days 2 Nights',
    route: 'Phewa Lake · Sarangkot',
    type: 'Leisure',
    agency: 'Phewa Holidays',
    includes: ['Sunrise at Sarangkot', 'Boating', 'Lakeside hotel'],
    price: '14,500',
    image: '/images/pokhara.jpg',
  },
  {
    name: 'Lumbini Pilgrimage',
    duration: '2 Days 1 Night',
    route: 'Lumbini, Rupandehi',
    type: 'Pilgrimage',
    agency: 'Siddhartha Journeys',
    includes: ['Maya Devi Temple', 'Monastic zone tour', 'Hotel stay'],
    price: '9,800',
    image: '/images/lumbini.jpg',
  },
  {
    name: 'Kathmandu Heritage Tour',
    duration: '3 Days 2 Nights',
    route: 'Kathmandu · Bhaktapur · Patan',
    type: 'Heritage',
    agency: 'Valley Heritage Tours',
    includes: ['Seven UNESCO sites', 'Licensed city guide', 'Entry fees'],
    price: '12,400',
    image: '/images/kathmandu.jpg',
  },
]

// Partner hotels and lodges across Nepal
export const hotels = [
  { name: 'Phewa Lakeside Retreat', type: 'Resort', town: 'Pokhara', district: 'Kaski', altitude: '822 m', rating: 4.8, reviews: 486, price: '9,500', features: ['Infinity pool', 'Lake view', 'Spa'], image: '/images/hotel-3.jpg' },
  { name: 'Thamel Courtyard Hotel', type: 'Boutique Hotel', town: 'Kathmandu', district: 'Kathmandu', altitude: '1,400 m', rating: 4.7, reviews: 392, price: '7,200', features: ['Garden courtyard', 'Airport pickup', 'Breakfast'], image: '/images/hotel-2.jpg' },
  { name: 'Everest Summit View Lodge', type: 'Mountain Lodge', town: 'Namche Bazaar', district: 'Solukhumbu', altitude: '3,440 m', rating: 4.8, reviews: 268, price: '5,400', features: ['Everest view', 'Heated rooms', 'Bakery'], image: '/images/hotel-1.jpg' },
  { name: 'Sauraha Riverside Resort', type: 'Jungle Lodge', town: 'Chitwan', district: 'Chitwan', altitude: '415 m', rating: 4.6, reviews: 341, price: '6,800', features: ['Safari desk', 'River view', 'Pool'], image: '/images/chitwan.jpg' },
  { name: 'Fishtail View Lodge', type: 'Teahouse', town: 'Ghandruk', district: 'Kaski', altitude: '1,940 m', rating: 4.7, reviews: 212, price: '3,200', features: ['Mountain view', 'Hot shower', 'Local kitchen'], image: '/images/hotel-4.jpg' },
  { name: 'Lumbini Garden Inn', type: 'Hotel', town: 'Lumbini', district: 'Rupandehi', altitude: '150 m', rating: 4.5, reviews: 157, price: '4,600', features: ['Near Maya Devi', 'Bicycle hire', 'Vegetarian menu'], image: '/images/lumbini.jpg' },
  { name: 'Jomsom Mountain Lodge', type: 'Mountain Lodge', town: 'Jomsom', district: 'Mustang', altitude: '2,720 m', rating: 4.5, reviews: 154, price: '6,100', features: ['Airport pickup', 'Heated rooms', 'Apple garden'], image: '/images/mustang.jpg' },
  { name: 'Kyanjin Valley Guest House', type: 'Teahouse', town: 'Langtang', district: 'Rasuwa', altitude: '3,870 m', rating: 4.4, reviews: 88, price: '2,400', features: ['Glacier view', 'Yak cheese', 'Wi-Fi'], image: '/images/gokyo.jpg' },
]
