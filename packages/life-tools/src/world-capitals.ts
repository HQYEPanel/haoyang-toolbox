/** 世界各国首都速查（本地数据）：约 190 个国家和地区的首都、英文名、ISO 代码与大洲，支持中英文搜索与国旗 Emoji。 */

export type Continent = "asia" | "europe" | "africa" | "namerica" | "samerica" | "oceania";

export interface CountryInfo {
  name: string;
  nameEn: string;
  capital: string;
  capitalEn: string;
  /** ISO 3166-1 两位代码，用于生成国旗 Emoji */
  code: string;
  continent: Continent;
}

export const CONTINENT_KEYS: Continent[] = ["asia", "europe", "africa", "namerica", "samerica", "oceania"];

type Row = [name: string, nameEn: string, capital: string, capitalEn: string, code: string, continent: Continent];

const ROWS: Row[] = [
  // 亚洲
  ["中国", "China", "北京", "Beijing", "CN", "asia"],
  ["日本", "Japan", "东京", "Tokyo", "JP", "asia"],
  ["韩国", "South Korea", "首尔", "Seoul", "KR", "asia"],
  ["朝鲜", "North Korea", "平壤", "Pyongyang", "KP", "asia"],
  ["蒙古", "Mongolia", "乌兰巴托", "Ulaanbaatar", "MN", "asia"],
  ["越南", "Vietnam", "河内", "Hanoi", "VN", "asia"],
  ["老挝", "Laos", "万象", "Vientiane", "LA", "asia"],
  ["柬埔寨", "Cambodia", "金边", "Phnom Penh", "KH", "asia"],
  ["泰国", "Thailand", "曼谷", "Bangkok", "TH", "asia"],
  ["缅甸", "Myanmar", "内比都", "Naypyidaw", "MM", "asia"],
  ["马来西亚", "Malaysia", "吉隆坡", "Kuala Lumpur", "MY", "asia"],
  ["新加坡", "Singapore", "新加坡", "Singapore", "SG", "asia"],
  ["印度尼西亚", "Indonesia", "雅加达", "Jakarta", "ID", "asia"],
  ["菲律宾", "Philippines", "马尼拉", "Manila", "PH", "asia"],
  ["文莱", "Brunei", "斯里巴加湾市", "Bandar Seri Begawan", "BN", "asia"],
  ["东帝汶", "Timor-Leste", "帝力", "Dili", "TL", "asia"],
  ["印度", "India", "新德里", "New Delhi", "IN", "asia"],
  ["巴基斯坦", "Pakistan", "伊斯兰堡", "Islamabad", "PK", "asia"],
  ["孟加拉国", "Bangladesh", "达卡", "Dhaka", "BD", "asia"],
  ["斯里兰卡", "Sri Lanka", "科伦坡", "Colombo", "LK", "asia"],
  ["尼泊尔", "Nepal", "加德满都", "Kathmandu", "NP", "asia"],
  ["不丹", "Bhutan", "廷布", "Thimphu", "BT", "asia"],
  ["马尔代夫", "Maldives", "马累", "Malé", "MV", "asia"],
  ["阿富汗", "Afghanistan", "喀布尔", "Kabul", "AF", "asia"],
  ["伊朗", "Iran", "德黑兰", "Tehran", "IR", "asia"],
  ["伊拉克", "Iraq", "巴格达", "Baghdad", "IQ", "asia"],
  ["叙利亚", "Syria", "大马士革", "Damascus", "SY", "asia"],
  ["黎巴嫩", "Lebanon", "贝鲁特", "Beirut", "LB", "asia"],
  ["约旦", "Jordan", "安曼", "Amman", "JO", "asia"],
  ["以色列", "Israel", "耶路撒冷", "Jerusalem", "IL", "asia"],
  ["巴勒斯坦", "Palestine", "拉姆安拉", "Ramallah", "PS", "asia"],
  ["沙特阿拉伯", "Saudi Arabia", "利雅得", "Riyadh", "SA", "asia"],
  ["阿联酋", "United Arab Emirates", "阿布扎比", "Abu Dhabi", "AE", "asia"],
  ["卡塔尔", "Qatar", "多哈", "Doha", "QA", "asia"],
  ["科威特", "Kuwait", "科威特城", "Kuwait City", "KW", "asia"],
  ["巴林", "Bahrain", "麦纳麦", "Manama", "BH", "asia"],
  ["阿曼", "Oman", "马斯喀特", "Muscat", "OM", "asia"],
  ["也门", "Yemen", "萨那", "Sanaa", "YE", "asia"],
  ["土耳其", "Turkey", "安卡拉", "Ankara", "TR", "asia"],
  ["塞浦路斯", "Cyprus", "尼科西亚", "Nicosia", "CY", "asia"],
  ["格鲁吉亚", "Georgia", "第比利斯", "Tbilisi", "GE", "asia"],
  ["亚美尼亚", "Armenia", "埃里温", "Yerevan", "AM", "asia"],
  ["阿塞拜疆", "Azerbaijan", "巴库", "Baku", "AZ", "asia"],
  ["哈萨克斯坦", "Kazakhstan", "阿斯塔纳", "Astana", "KZ", "asia"],
  ["乌兹别克斯坦", "Uzbekistan", "塔什干", "Tashkent", "UZ", "asia"],
  ["土库曼斯坦", "Turkmenistan", "阿什哈巴德", "Ashgabat", "TM", "asia"],
  ["吉尔吉斯斯坦", "Kyrgyzstan", "比什凯克", "Bishkek", "KG", "asia"],
  ["塔吉克斯坦", "Tajikistan", "杜尚别", "Dushanbe", "TJ", "asia"],
  // 欧洲
  ["英国", "United Kingdom", "伦敦", "London", "GB", "europe"],
  ["法国", "France", "巴黎", "Paris", "FR", "europe"],
  ["德国", "Germany", "柏林", "Berlin", "DE", "europe"],
  ["意大利", "Italy", "罗马", "Rome", "IT", "europe"],
  ["西班牙", "Spain", "马德里", "Madrid", "ES", "europe"],
  ["葡萄牙", "Portugal", "里斯本", "Lisbon", "PT", "europe"],
  ["荷兰", "Netherlands", "阿姆斯特丹", "Amsterdam", "NL", "europe"],
  ["比利时", "Belgium", "布鲁塞尔", "Brussels", "BE", "europe"],
  ["卢森堡", "Luxembourg", "卢森堡", "Luxembourg", "LU", "europe"],
  ["瑞士", "Switzerland", "伯尔尼", "Bern", "CH", "europe"],
  ["奥地利", "Austria", "维也纳", "Vienna", "AT", "europe"],
  ["瑞典", "Sweden", "斯德哥尔摩", "Stockholm", "SE", "europe"],
  ["挪威", "Norway", "奥斯陆", "Oslo", "NO", "europe"],
  ["丹麦", "Denmark", "哥本哈根", "Copenhagen", "DK", "europe"],
  ["芬兰", "Finland", "赫尔辛基", "Helsinki", "FI", "europe"],
  ["冰岛", "Iceland", "雷克雅未克", "Reykjavik", "IS", "europe"],
  ["爱尔兰", "Ireland", "都柏林", "Dublin", "IE", "europe"],
  ["波兰", "Poland", "华沙", "Warsaw", "PL", "europe"],
  ["捷克", "Czechia", "布拉格", "Prague", "CZ", "europe"],
  ["斯洛伐克", "Slovakia", "布拉迪斯拉发", "Bratislava", "SK", "europe"],
  ["匈牙利", "Hungary", "布达佩斯", "Budapest", "HU", "europe"],
  ["罗马尼亚", "Romania", "布加勒斯特", "Bucharest", "RO", "europe"],
  ["保加利亚", "Bulgaria", "索非亚", "Sofia", "BG", "europe"],
  ["希腊", "Greece", "雅典", "Athens", "GR", "europe"],
  ["塞尔维亚", "Serbia", "贝尔格莱德", "Belgrade", "RS", "europe"],
  ["克罗地亚", "Croatia", "萨格勒布", "Zagreb", "HR", "europe"],
  ["斯洛文尼亚", "Slovenia", "卢布尔雅那", "Ljubljana", "SI", "europe"],
  ["波黑", "Bosnia and Herzegovina", "萨拉热窝", "Sarajevo", "BA", "europe"],
  ["黑山", "Montenegro", "波德戈里察", "Podgorica", "ME", "europe"],
  ["北马其顿", "North Macedonia", "斯科普里", "Skopje", "MK", "europe"],
  ["阿尔巴尼亚", "Albania", "地拉那", "Tirana", "AL", "europe"],
  ["乌克兰", "Ukraine", "基辅", "Kyiv", "UA", "europe"],
  ["白俄罗斯", "Belarus", "明斯克", "Minsk", "BY", "europe"],
  ["摩尔多瓦", "Moldova", "基希讷乌", "Chisinau", "MD", "europe"],
  ["立陶宛", "Lithuania", "维尔纽斯", "Vilnius", "LT", "europe"],
  ["拉脱维亚", "Latvia", "里加", "Riga", "LV", "europe"],
  ["爱沙尼亚", "Estonia", "塔林", "Tallinn", "EE", "europe"],
  ["马耳他", "Malta", "瓦莱塔", "Valletta", "MT", "europe"],
  ["摩纳哥", "Monaco", "摩纳哥", "Monaco", "MC", "europe"],
  ["安道尔", "Andorra", "安道尔城", "Andorra la Vella", "AD", "europe"],
  ["列支敦士登", "Liechtenstein", "瓦杜兹", "Vaduz", "LI", "europe"],
  ["圣马力诺", "San Marino", "圣马力诺", "San Marino", "SM", "europe"],
  ["梵蒂冈", "Vatican City", "梵蒂冈城", "Vatican City", "VA", "europe"],
  ["俄罗斯", "Russia", "莫斯科", "Moscow", "RU", "europe"],
  // 非洲
  ["埃及", "Egypt", "开罗", "Cairo", "EG", "africa"],
  ["利比亚", "Libya", "的黎波里", "Tripoli", "LY", "africa"],
  ["突尼斯", "Tunisia", "突尼斯", "Tunis", "TN", "africa"],
  ["阿尔及利亚", "Algeria", "阿尔及尔", "Algiers", "DZ", "africa"],
  ["摩洛哥", "Morocco", "拉巴特", "Rabat", "MA", "africa"],
  ["苏丹", "Sudan", "喀土穆", "Khartoum", "SD", "africa"],
  ["南苏丹", "South Sudan", "朱巴", "Juba", "SS", "africa"],
  ["埃塞俄比亚", "Ethiopia", "亚的斯亚贝巴", "Addis Ababa", "ET", "africa"],
  ["肯尼亚", "Kenya", "内罗毕", "Nairobi", "KE", "africa"],
  ["坦桑尼亚", "Tanzania", "多多马", "Dodoma", "TZ", "africa"],
  ["乌干达", "Uganda", "坎帕拉", "Kampala", "UG", "africa"],
  ["卢旺达", "Rwanda", "基加利", "Kigali", "RW", "africa"],
  ["布隆迪", "Burundi", "基特加", "Gitega", "BI", "africa"],
  ["刚果（金）", "DR Congo", "金沙萨", "Kinshasa", "CD", "africa"],
  ["刚果（布）", "Republic of the Congo", "布拉柴维尔", "Brazzaville", "CG", "africa"],
  ["加蓬", "Gabon", "利伯维尔", "Libreville", "GA", "africa"],
  ["赤道几内亚", "Equatorial Guinea", "马拉博", "Malabo", "GQ", "africa"],
  ["喀麦隆", "Cameroon", "雅温得", "Yaounde", "CM", "africa"],
  ["中非共和国", "Central African Republic", "班吉", "Bangui", "CF", "africa"],
  ["乍得", "Chad", "恩贾梅纳", "N'Djamena", "TD", "africa"],
  ["尼日尔", "Niger", "尼亚美", "Niamey", "NE", "africa"],
  ["尼日利亚", "Nigeria", "阿布贾", "Abuja", "NG", "africa"],
  ["贝宁", "Benin", "波多诺伏", "Porto-Novo", "BJ", "africa"],
  ["多哥", "Togo", "洛美", "Lome", "TG", "africa"],
  ["加纳", "Ghana", "阿克拉", "Accra", "GH", "africa"],
  ["科特迪瓦", "Côte d'Ivoire", "亚穆苏克罗", "Yamoussoukro", "CI", "africa"],
  ["马里", "Mali", "巴马科", "Bamako", "ML", "africa"],
  ["布基纳法索", "Burkina Faso", "瓦加杜古", "Ouagadougou", "BF", "africa"],
  ["塞内加尔", "Senegal", "达喀尔", "Dakar", "SN", "africa"],
  ["冈比亚", "Gambia", "班珠尔", "Banjul", "GM", "africa"],
  ["几内亚", "Guinea", "科纳克里", "Conakry", "GN", "africa"],
  ["塞拉利昂", "Sierra Leone", "弗里敦", "Freetown", "SL", "africa"],
  ["利比里亚", "Liberia", "蒙罗维亚", "Monrovia", "LR", "africa"],
  ["毛里塔尼亚", "Mauritania", "努瓦克肖特", "Nouakchott", "MR", "africa"],
  ["安哥拉", "Angola", "罗安达", "Luanda", "AO", "africa"],
  ["赞比亚", "Zambia", "卢萨卡", "Lusaka", "ZM", "africa"],
  ["津巴布韦", "Zimbabwe", "哈拉雷", "Harare", "ZW", "africa"],
  ["莫桑比克", "Mozambique", "马普托", "Maputo", "MZ", "africa"],
  ["博茨瓦纳", "Botswana", "哈博罗内", "Gaborone", "BW", "africa"],
  ["纳米比亚", "Namibia", "温得和克", "Windhoek", "NA", "africa"],
  ["南非", "South Africa", "比勒陀利亚", "Pretoria", "ZA", "africa"],
  ["斯威士兰", "Eswatini", "姆巴巴内", "Mbabane", "SZ", "africa"],
  ["莱索托", "Lesotho", "马塞卢", "Maseru", "LS", "africa"],
  ["马达加斯加", "Madagascar", "塔那那利佛", "Antananarivo", "MG", "africa"],
  ["毛里求斯", "Mauritius", "路易港", "Port Louis", "MU", "africa"],
  ["塞舌尔", "Seychelles", "维多利亚", "Victoria", "SC", "africa"],
  ["科摩罗", "Comoros", "莫罗尼", "Moroni", "KM", "africa"],
  ["圣多美和普林西比", "Sao Tome and Principe", "圣多美", "Sao Tome", "ST", "africa"],
  ["索马里", "Somalia", "摩加迪沙", "Mogadishu", "SO", "africa"],
  ["厄立特里亚", "Eritrea", "阿斯马拉", "Asmara", "ER", "africa"],
  ["吉布提", "Djibouti", "吉布提", "Djibouti", "DJ", "africa"],
  ["佛得角", "Cape Verde", "普拉亚", "Praia", "CV", "africa"],
  ["马拉维", "Malawi", "利隆圭", "Lilongwe", "MW", "africa"],
  // 北美洲
  ["美国", "United States", "华盛顿", "Washington, D.C.", "US", "namerica"],
  ["加拿大", "Canada", "渥太华", "Ottawa", "CA", "namerica"],
  ["墨西哥", "Mexico", "墨西哥城", "Mexico City", "MX", "namerica"],
  ["危地马拉", "Guatemala", "危地马拉城", "Guatemala City", "GT", "namerica"],
  ["伯利兹", "Belize", "贝尔莫潘", "Belmopan", "BZ", "namerica"],
  ["洪都拉斯", "Honduras", "特古西加尔巴", "Tegucigalpa", "HN", "namerica"],
  ["萨尔瓦多", "El Salvador", "圣萨尔瓦多", "San Salvador", "SV", "namerica"],
  ["尼加拉瓜", "Nicaragua", "马那瓜", "Managua", "NI", "namerica"],
  ["哥斯达黎加", "Costa Rica", "圣何塞", "San Jose", "CR", "namerica"],
  ["巴拿马", "Panama", "巴拿马城", "Panama City", "PA", "namerica"],
  ["古巴", "Cuba", "哈瓦那", "Havana", "CU", "namerica"],
  ["牙买加", "Jamaica", "金斯敦", "Kingston", "JM", "namerica"],
  ["海地", "Haiti", "太子港", "Port-au-Prince", "HT", "namerica"],
  ["多米尼加", "Dominican Republic", "圣多明各", "Santo Domingo", "DO", "namerica"],
  ["巴哈马", "Bahamas", "拿骚", "Nassau", "BS", "namerica"],
  ["特立尼达和多巴哥", "Trinidad and Tobago", "西班牙港", "Port of Spain", "TT", "namerica"],
  ["巴巴多斯", "Barbados", "布里奇敦", "Bridgetown", "BB", "namerica"],
  // 南美洲
  ["巴西", "Brazil", "巴西利亚", "Brasilia", "BR", "samerica"],
  ["阿根廷", "Argentina", "布宜诺斯艾利斯", "Buenos Aires", "AR", "samerica"],
  ["智利", "Chile", "圣地亚哥", "Santiago", "CL", "samerica"],
  ["秘鲁", "Peru", "利马", "Lima", "PE", "samerica"],
  ["哥伦比亚", "Colombia", "波哥大", "Bogota", "CO", "samerica"],
  ["委内瑞拉", "Venezuela", "加拉加斯", "Caracas", "VE", "samerica"],
  ["厄瓜多尔", "Ecuador", "基多", "Quito", "EC", "samerica"],
  ["玻利维亚", "Bolivia", "苏克雷", "Sucre", "BO", "samerica"],
  ["巴拉圭", "Paraguay", "亚松森", "Asuncion", "PY", "samerica"],
  ["乌拉圭", "Uruguay", "蒙得维的亚", "Montevideo", "UY", "samerica"],
  ["圭亚那", "Guyana", "乔治敦", "Georgetown", "GY", "samerica"],
  ["苏里南", "Suriname", "帕拉马里博", "Paramaribo", "SR", "samerica"],
  // 大洋洲
  ["澳大利亚", "Australia", "堪培拉", "Canberra", "AU", "oceania"],
  ["新西兰", "New Zealand", "惠灵顿", "Wellington", "NZ", "oceania"],
  ["巴布亚新几内亚", "Papua New Guinea", "莫尔兹比港", "Port Moresby", "PG", "oceania"],
  ["斐济", "Fiji", "苏瓦", "Suva", "FJ", "oceania"],
  ["所罗门群岛", "Solomon Islands", "霍尼亚拉", "Honiara", "SB", "oceania"],
  ["瓦努阿图", "Vanuatu", "维拉港", "Port Vila", "VU", "oceania"],
  ["萨摩亚", "Samoa", "阿皮亚", "Apia", "WS", "oceania"],
  ["汤加", "Tonga", "努库阿洛法", "Nuku'alofa", "TO", "oceania"],
  ["基里巴斯", "Kiribati", "塔拉瓦", "Tarawa", "KI", "oceania"],
  ["密克罗尼西亚联邦", "Micronesia", "帕利基尔", "Palikir", "FM", "oceania"],
  ["马绍尔群岛", "Marshall Islands", "马朱罗", "Majuro", "MH", "oceania"],
  ["帕劳", "Palau", "梅莱凯奥克", "Ngerulmud", "PW", "oceania"],
  ["瑙鲁", "Nauru", "亚伦", "Yaren", "NR", "oceania"],
  ["图瓦卢", "Tuvalu", "富纳富提", "Funafuti", "TV", "oceania"],
];

export const COUNTRIES: CountryInfo[] = ROWS.map(([name, nameEn, capital, capitalEn, code, continent]) => ({
  name,
  nameEn,
  capital,
  capitalEn,
  code,
  continent,
}));

/** 由两位 ISO 代码生成国旗 Emoji；代码非法时返回空串。 */
export function flagEmoji(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return "";
  const upper = code.toUpperCase();
  const base = 0x1f1e6;
  return String.fromCodePoint(base + upper.charCodeAt(0) - 65, base + upper.charCodeAt(1) - 65);
}

/** 按名称 / 首都 / 英文名搜索，并可限定大洲；空查询返回全部。 */
export function searchCountries(query: string, continent: Continent | "all" = "all"): CountryInfo[] {
  const q = query.trim().toLowerCase();
  return COUNTRIES.filter((item) => {
    if (continent !== "all" && item.continent !== continent) return false;
    if (!q) return true;
    return (
      item.name.includes(q) ||
      item.capital.includes(q) ||
      item.nameEn.toLowerCase().includes(q) ||
      item.capitalEn.toLowerCase().includes(q) ||
      item.code.toLowerCase() === q
    );
  });
}
