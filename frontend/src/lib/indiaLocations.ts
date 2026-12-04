// 28 Indian States and their major/comprehensive cities
export interface StateLocation {
  name: string;
  cities: string[];
}

export const INDIAN_STATES: StateLocation[] = [
  {
    name: "Andhra Pradesh",
    cities: [
      "Visakhapatnam", "Vijayawada", "Guntur", "Nellore", "Kurnool",
      "Kakinada", "Rajahmundry", "Tirupati", "Kadapa", "Anantapur",
      "Vizianagaram", "Eluru", "Ongole", "Nandyal", "Machilipatnam",
      "Adoni", "Tenali", "Chittoor", "Hindupur", "Proddatur", "Bhimavaram"
    ].sort(),
  },
  {
    name: "Arunachal Pradesh",
    cities: [
      "Itanagar", "Naharlagun", "Pasighat", "Namsai", "Tawang",
      "Ziro", "Bomdila", "Tezu", "Roing", "Aalo", "Changlang", "Khonsa"
    ].sort(),
  },
  {
    name: "Assam",
    cities: [
      "Guwahati", "Silchar", "Dibrugarh", "Jorhat", "Nagaon",
      "Tinsukia", "Tezpur", "Bongaigaon", "Dhubri", "Diphu",
      "North Lakhimpur", "Karimganj", "Sivasagar", "Goalpara", "Barpeta"
    ].sort(),
  },
  {
    name: "Bihar",
    cities: [
      "Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Purnia",
      "Darbhanga", "Bihar Sharif", "Arrah", "Begusarai", "Katihar",
      "Munger", "Chhapra", "Danapur", "Saharsa", "Sasaram",
      "Hajipur", "Dehri", "Siwan", "Motihari", "Nawada", "Bettiah"
    ].sort(),
  },
  {
    name: "Chhattisgarh",
    cities: [
      "Raipur", "Bhilai", "Bilaspur", "Korba", "Rajnandgaon",
      "Jagdalpur", "Raigarh", "Ambikapur", "Dhamtari", "Mahasamund",
      "Chirmiri", "Durg", "Bhatapara", "Kanker", "Kawardha"
    ].sort(),
  },
  {
    name: "Goa",
    cities: [
      "Panaji", "Margao", "Vasco da Gama", "Mapusa", "Ponda",
      "Bicholim", "Curchorem", "Cuncolim", "Valpoi", "Sanquelim"
    ].sort(),
  },
  {
    name: "Gujarat",
    cities: [
      "Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar",
      "Jamnagar", "Junagadh", "Gandhinagar", "Anand", "Navsari",
      "Morbi", "Nadiad", "Surendranagar", "Bharuch", "Mehsana",
      "Bhuj", "Porbandar", "Palanpur", "Valsad", "Vapi", "Gondal", "Veraval"
    ].sort(),
  },
  {
    name: "Haryana",
    cities: [
      "Gurugram", "Faridabad", "Panipat", "Ambala", "Yamunanagar",
      "Rohtak", "Hisar", "Karnal", "Sonipat", "Panchkula",
      "Bhiwani", "Sirsa", "Bahadurgarh", "Jind", "Thanesar",
      "Kaithal", "Rewari", "Palwal", "Hansi", "Narnaul"
    ].sort(),
  },
  {
    name: "Himachal Pradesh",
    cities: [
      "Shimla", "Dharamshala", "Mandi", "Solan", "Baddi",
      "Nahan", "Kullu", "Manali", "Chamba", "Una",
      "Hamirpur", "Bilaspur", "Palampur", "Paonta Sahib", "Sundarnagar"
    ].sort(),
  },
  {
    name: "Jharkhand",
    cities: [
      "Ranchi", "Jamshedpur", "Dhanbad", "Bokaro Steel City", "Deoghar",
      "Phusro", "Hazaribagh", "Giridih", "Ramgarh", "Medininagar",
      "Chirkunda", "Chaibasa", "Dumka", "Sahibganj", "Jhumri Telaiya"
    ].sort(),
  },
  {
    name: "Karnataka",
    cities: [
      "Bengaluru", "Mysuru", "Hubballi-Dharwad", "Mangaluru", "Belagavi",
      "Kalaburagi", "Davanagere", "Ballari", "Vijayapura", "Shivamogga",
      "Tumakuru", "Raichur", "Bidar", "Hosapete", "Gadag",
      "Hassan", "Udupi", "Robertsonpet", "Bhadravati", "Chitradurga", "Kolar"
    ].sort(),
  },
  {
    name: "Kerala",
    cities: [
      "Thiruvananthapuram", "Kochi", "Kozhikode", "Kollam", "Thrissur",
      "Kannur", "Alappuzha", "Kottayam", "Palakkad", "Manjeri",
      "Thalassery", "Ponnani", "Vatakara", "Kanhangad", "Payyanur",
      "Koyilandy", "Neyyattinkara", "Beypore", "Kayamkulam", "Malappuram"
    ].sort(),
  },
  {
    name: "Madhya Pradesh",
    cities: [
      "Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain",
      "Sagar", "Dewas", "Satna", "Ratlam", "Rewa",
      "Murwara (Katni)", "Singrauli", "Burhanpur", "Khandwa", "Bhind",
      "Chhindwara", "Guna", "Shivpuri", "Vidisha", "Damoh", "Mandsaur"
    ].sort(),
  },
  {
    name: "Maharashtra",
    cities: [
      "Mumbai", "Pune", "Nagpur", "Thane", "Pimpri-Chinchwad",
      "Nashik", "Kalyan-Dombivli", "Vasai-Virar", "Aurangabad (Chhatrapati Sambhajinagar)",
      "Navi Mumbai", "Solapur", "Mira-Bhayandar", "Bhiwandi", "Amravati",
      "Nanded", "Kolhapur", "Akola", "Ulhasnagar", "Sangli-Miraj",
      "Malegaon", "Jalgaon", "Latur", "Dhule", "Ahmednagar", "Chandrapur", "Parbhani"
    ].sort(),
  },
  {
    name: "Manipur",
    cities: [
      "Imphal", "Thoubal", "Bishnupur", "Churachandpur", "Kakching",
      "Ukhrul", "Senapati", "Tamenglong", "Jiribam", "Moreh"
    ].sort(),
  },
  {
    name: "Meghalaya",
    cities: [
      "Shillong", "Tura", "Nongstoin", "Jowai", "Baghmara",
      "Williamnagar", "Resubelpara", "Mairang", "Nongpoh", "Cherrapunji"
    ].sort(),
  },
  {
    name: "Mizoram",
    cities: [
      "Aizawl", "Lunglei", "Saiha", "Champhai", "Kolasib",
      "Serchhip", "Lawngtlai", "Mamit", "Hnahthial", "Khawzawl"
    ].sort(),
  },
  {
    name: "Nagaland",
    cities: [
      "Kohima", "Dimapur", "Mokokchung", "Tuensang", "Wokha",
      "Zunheboto", "Mon", "Phek", "Kiphire", "Longleng", "Peren", "Chumukedima"
    ].sort(),
  },
  {
    name: "Odisha",
    cities: [
      "Bhubaneswar", "Cuttack", "Rourkela", "Berhampur", "Sambalpur",
      "Puri", "Balasore", "Bhadrak", "Baripada", "Jharsuguda",
      "Jeypore", "Bargarh", "Rayagada", "Bolangir", "Angul", "Dhenkanal"
    ].sort(),
  },
  {
    name: "Punjab",
    cities: [
      "Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda",
      "Hoshiarpur", "Mohali (SAS Nagar)", "Batala", "Pathankot", "Moga",
      "Abohar", "Malerkotla", "Khanna", "Phagwara", "Muktsar", "Barnala", "Firozpur"
    ].sort(),
  },
  {
    name: "Rajasthan",
    cities: [
      "Jaipur", "Jodhpur", "Kota", "Bikaner", "Ajmer",
      "Udaipur", "Bhilwara", "Alwar", "Bharatpur", "Sikar",
      "Pali", "Sri Ganganagar", "Kishangarh", "Baran", "Hanumangarh",
      "Beawar", "Dholpur", "Sawai Madhopur", "Churu", "Jhunjhunu", "Chittorgarh"
    ].sort(),
  },
  {
    name: "Sikkim",
    cities: [
      "Gangtok", "Namchi", "Gyalshing", "Mangan", "Rangpo",
      "Singtam", "Jorethang", "Nayabazar", "Rhenock"
    ].sort(),
  },
  {
    name: "Tamil Nadu",
    cities: [
      "Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem",
      "Tirunelveli", "Tiruppur", "Ranipet", "Nagercoil", "Thanjavur",
      "Vellore", "Kancheepuram", "Erode", "Dindigul", "Cuddalore",
      "Kumbakonam", "Rajapalayam", "Pudukkottai", "Hosur", "Ambur", "Karaikudi"
    ].sort(),
  },
  {
    name: "Telangana",
    cities: [
      "Hyderabad", "Warangal", "Nizamabad", "Khammam", "Karimnagar",
      "Ramagundam", "Mahbubnagar", "Nalgonda", "Adilabad", "Suryapet",
      "Miryalaguda", "Siddipet", "Jagtial", "Mancherial", "Kothagudem", "Nirmal"
    ].sort(),
  },
  {
    name: "Tripura",
    cities: [
      "Agartala", "Dharmanagar", "Udaipur", "Kailashahar", "Bishalgarh",
      "Teliamura", "Khowai", "Belonia", "Melaghar", "Ambassa", "Sabroom"
    ].sort(),
  },
  {
    name: "Uttar Pradesh",
    cities: [
      "Lucknow", "Kanpur", "Ghaziabad", "Agra", "Meerut",
      "Varanasi", "Prayagraj (Allahabad)", "Bareilly", "Aligarh", "Moradabad",
      "Saharanpur", "Gorakhpur", "Noida", "Greater Noida", "Firozabad",
      "Jhansi", "Muzaffarnagar", "Mathura", "Ayodhya", "Rampur",
      "Shahjahanpur", "Farrukhabad", "Hapur", "Etawah", "Mirzapur", "Bulandshahr"
    ].sort(),
  },
  {
    name: "Uttarakhand",
    cities: [
      "Dehradun", "Haridwar", "Roorkee", "Haldwani", "Rudrapur",
      "Kashipur", "Rishikesh", "Pithoragarh", "Ramnagar", "Manglaur",
      "Kotdwar", "Mussoorie", "Nainital", "Almora", "Tehri"
    ].sort(),
  },
  {
    name: "West Bengal",
    cities: [
      "Kolkata", "Howrah", "Asansol", "Siliguri", "Durgapur",
      "Bardhaman", "Malda", "Baharampur", "Habra", "Kharagpur",
      "Shantipur", "Dankuni", "Dhulian", "Ranaghat", "Haldia",
      "Raiganj", "Krishnanagar", "Nabadwip", "Midnapore", "Jalpaiguri", "Balurghat"
    ].sort(),
  },
];

export const STATE_NAMES = INDIAN_STATES.map((s) => s.name);

export function getCitiesByState(stateName: string): string[] {
  const match = INDIAN_STATES.find(
    (s) => s.name.toLowerCase() === stateName.trim().toLowerCase()
  );
  return match ? match.cities : [];
}
