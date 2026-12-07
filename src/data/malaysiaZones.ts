export interface MalaysiaZone {
  code: string
  name: string
  state: string
  lat: number
  lng: number
}

export const MALAYSIA_ZONES: MalaysiaZone[] = [
  { code: 'WLY01', name: 'Kuala Lumpur & Putrajaya', state: 'Wilayah Persekutuan', lat: 3.139, lng: 101.6869 },
  { code: 'WLY02', name: 'Labuan', state: 'Wilayah Persekutuan', lat: 5.2831, lng: 115.2308 },
  { code: 'SGR01', name: 'Gombak, Petaling, Sepang, Hulu Langat, Hulu Selangor, S.Alam', state: 'Selangor', lat: 3.0738, lng: 101.5183 },
  { code: 'SGR02', name: 'Kuala Selangor, Sabak Bernam', state: 'Selangor', lat: 3.35, lng: 101.25 },
  { code: 'SGR03', name: 'Klang, Kuala Langat', state: 'Selangor', lat: 3.0449, lng: 101.4456 },
  { code: 'JHR01', name: 'Pulau Aur & Pulau Pemanggil', state: 'Johor', lat: 2.45, lng: 104.5167 },
  { code: 'JHR02', name: 'Johor Bahru, Kota Tinggi, Mersing, Kulai', state: 'Johor', lat: 1.4927, lng: 103.7414 },
  { code: 'JHR03', name: 'Kluang, Pontian', state: 'Johor', lat: 2.0301, lng: 103.3185 },
  { code: 'JHR04', name: 'Batu Pahat, Muar, Segamat, Gemas Johor, Tangkak', state: 'Johor', lat: 1.8548, lng: 102.9325 },
  { code: 'PNG01', name: 'Seluruh Negeri Pulau Pinang', state: 'Pulau Pinang', lat: 5.4141, lng: 100.3288 },
  { code: 'PRK01', name: 'Tapah, Slim River, Tanjung Malim', state: 'Perak', lat: 4.1973, lng: 101.2614 },
  { code: 'PRK02', name: 'Kuala Kangsar, Sg. Siput, Ipoh, Batu Gajah, Kampar', state: 'Perak', lat: 4.5975, lng: 101.0901 },
  { code: 'KDH01', name: 'Kota Setar, Kubang Pasu, Pokok Sena', state: 'Kedah', lat: 6.1248, lng: 100.3678 },
  { code: 'KTN01', name: 'Bachok, Kota Bharu, Machang, Pasir Mas, Pasir Puteh, Tanah Merah, Tumpat', state: 'Kelantan', lat: 6.1254, lng: 102.2381 },
  { code: 'TRG01', name: 'Kuala Terengganu, Marang, Kuala Nerus', state: 'Terengganu', lat: 5.3296, lng: 103.137 },
  { code: 'PHG02', name: 'Kuantan, Pekan, Rompin, Muadzam Shah', state: 'Pahang', lat: 3.8077, lng: 103.326 },
  { code: 'MLK01', name: 'Seluruh Negeri Melaka', state: 'Melaka', lat: 2.1896, lng: 102.2501 },
  { code: 'NSN01', name: 'Tampin, Jempol', state: 'Negeri Sembilan', lat: 2.4701, lng: 102.2302 },
  { code: 'NSN02', name: 'Jelebu, Kuala Pilah, Rembau', state: 'Negeri Sembilan', lat: 2.7258, lng: 101.9424 },
  { code: 'SBH07', name: 'Kota Kinabalu, Ranau, Kota Belud, Tuaran, Penampang, Papar, Putatan', state: 'Sabah', lat: 5.9804, lng: 116.0735 },
  { code: 'SWK08', name: 'Kuching, Bau, Lundu, Samarahan', state: 'Sarawak', lat: 1.5533, lng: 110.3592 },
  { code: 'PLS01', name: 'Kangar, Padang Besar, Arau', state: 'Perlis', lat: 6.4449, lng: 100.2048 },
]

export const DEFAULT_ZONE_CODE = 'WLY01'

export function getZoneByCode(code: string): MalaysiaZone {
  return MALAYSIA_ZONES.find((z) => z.code === code) ?? MALAYSIA_ZONES[0]
}
