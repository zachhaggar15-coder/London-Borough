import { COMMUTE_MODEL_REVIEW_AS_OF } from "@/lib/commute-details";
import { RENT_MARKET_REVIEW_AS_OF } from "@/lib/data/rent-market";

export const AREA_REVIEW="2026-12-13";
const ROYAL="https://www.royalparks.org.uk";
const COUNCIL="https://www.southwark.gov.uk";
export const EVIDENCE_TOPICS=[
  {id:"parks-and-running",title:"London parks and running near your shortlist",summary:"Source-linked park options for a regular run, without made-up loop distances or route guarantees."},
  {id:"free-facilities",title:"Free local activities and community facilities",summary:"A checked Southwark pilot with parks, outdoor exercise and a public library. Paid extras are separate."},
  {id:"housing-stock",title:"London housing stock composition",summary:"See what the Census says about London dwellings, and why it cannot tell you what is available to rent today."},
  {id:"walking-barriers",title:"London walking access: steps, surfaces and slopes",summary:"Documented local barriers at exact entrances or paths, not blanket area ratings."},
  {id:"room-rent-snapshots",title:"London room-rent snapshots with sample coverage",summary:"Two published Inner London room-ad reports, with geography, dated periods and visible sample limitations."},
] as const;
export const HOUSING_SOURCE="https://www.ons.gov.uk/peoplepopulationandcommunity/housing/articles/housinginenglandandwales/2021comparedwith2011";
export const HOUSING_COMPOSITION=[
  {label:"Flats, maisonettes and apartments",v2011:51.7,v2021:55.9,count2021:"About 2.1 million"},
  {label:"Terraced dwellings",v2011:23.1,v2021:20.5,count2021:"759,820"},
  {label:"All other dwelling types combined",v2011:25.2,v2021:23.6,count2021:"Not shown in the article summary"},
];

export const ROOM_SNAPSHOTS=[
  {period:"Q2 2026 (April–June)",area:"Inner London",gbp:979,sample:"Almost 150,000 London room ads in the underlying London release; Inner London-only count not stated.",scope:"Asking rents including bills; whole homes and rooms below £150/month excluded. London postcodes with fewer than 25 ads excluded.",link:"https://www.spareroom.co.uk/statistics/london-rental-supply-q2-2026/"},
  {period:"Q3 2026 (July–September)",area:"Inner London",gbp:1002,sample:"Almost 103,000 London room ads in the underlying London release; Inner London-only count not stated.",scope:"Asking rents including bills; whole homes and rooms below £150/month excluded. London postcodes with fewer than 25 ads excluded.",link:"https://www.spareroom.co.uk/statistics/london-room-rents-q3-2026"},
];

export const PARKS=[
  {areaId:"richmond",area:"Richmond",name:"Richmond Park",note:"The Royal Parks identifies a network of smaller paths for running. Check gate hours, hill sections, surfaces and the park’s deer guidance before choosing a loop.",source:ROYAL+"/visit/parks/richmond-park/faqs"},
  {areaId:"camden",area:"Camden",name:"The Regent’s Park & Primrose Hill",note:"The Royal Parks lists free park access and separate sports facilities. Pick a route within your preferred gradient and check which entrances are open; paid facilities are not part of this recommendation.",source:ROYAL+"/visit/parks/regents-park-primrose-hill/sport-leisure"},
  {areaId:"greenwich",area:"Greenwich",name:"Greenwich Park",note:"The manager's map is a better starting point than a guessed distance. The slope to the Royal Observatory is steep; check the route you would actually run.",source:ROYAL+"/visit/parks/greenwich-park/map"},
];
export const FACILITIES=[
  {areaId:"elephant-castle",area:"Elephant & Castle",name:"Geraldine Mary Harmsworth Park outdoor gym",note:"The council lists the outdoor gym by its sports facility. Southwark’s public outdoor gyms are free to use; separately booked sports are not included.",source:COUNCIL+"/culture-and-sport/parks-and-open-spaces/find-park/geraldine-mary-harmsworth-park"},
  {areaId:"bermondsey",area:"Bermondsey / Canada Water area",name:"Canada Water Library",note:"Southwark offers a free library card. Check this branch for opening hours, and which facilities require membership or booking.",source:COUNCIL+"/culture-and-sport/libraries/find-library/canada-water-library"},
  {areaId:"camberwell",area:"Camberwell / Walworth area",name:"Burgess Park",note:"The council lists this park as free to visit, with outdoor exercise equipment. A court or sports-centre booking can have a separate charge.",source:COUNCIL+"/culture-and-sport/parks-and-open-spaces/find-park/burgess-park?chapter=4&displaypref=default"},
];
export const ACCESS_NOTES=[
  {areaId:"richmond",area:"Richmond",name:"Richmond Park: Richmond Gate to Petersham Gate",note:"The Royal Parks maps a steep slope on this section. This is not a surveyed gradient or a judgement about all entrances.",source:ROYAL+"/visit/parks/richmond-park/map"},
  {areaId:"greenwich",area:"Greenwich",name:"Greenwich Park: route towards the Royal Observatory",note:"The park describes the hill as steep. Support services and opening times vary; check the exact entrance and route.",source:ROYAL+"/visit/parks/greenwich-park/greenwich-park-mobility-buggy-service"},
  {areaId:"camden",area:"Camden / Regent’s Canal",name:"Little Venice to Camden: signed towpath re-entry",note:"The Canal & River Trust’s published walk includes a re-entry down steep steps. Do not assume the suggested walk is step-free; plan an alternative with an operator map.",source:"https://canalrivertrust.org.uk/things-to-do/walking/canal-and-river-walks-near-me/little-venice-to-camden-walk"},
  {areaId:"hackney-central",area:"Regent’s Canal near Broadway Market",name:"Broadway Market Visitor Mooring: paving and verge",note:"The Canal & River Trust reports brick/concrete paving on the shorter-stay section and some grass verge nearer the longer-stay access point. That note covers the mooring section only, not the route from a home.",source:"https://canalrivertrust.org.uk/boating/boater-welfare-and-accessibility/disabled-boaters-information/accessible-moorings-london-and-south-east"},
];

export const FRESHNESS_ROWS=[
  {title:"London room-rent model",period:`Inputs reviewed ${RENT_MARKET_REVIEW_AS_OF}`,date:RENT_MARKET_REVIEW_AS_OF,live:false,scope:"Neighbourhood estimate using regional samples or local overrides; not listings.",href:"/london-rent-index"},
  {title:"London area-to-hub commute model",period:`Model reviewed ${COMMUTE_MODEL_REVIEW_AS_OF}`,date:COMMUTE_MODEL_REVIEW_AS_OF,live:false,scope:"Reviewed matrix or distance model. TfL routing is separate and can be cached.",href:"/methodology"},
  {title:"SpareRoom Inner London room ads",period:"Q2 and Q3 2026",date:"2026-09-30",live:false,scope:"Published ad sample reports; exact Inner London count not published on these release pages.",href:"/area-evidence/room-rent-snapshots"},
  {title:"ONS housing stock",period:"Census day, 21 March 2021",date:"2021-03-21",live:false,scope:"Occupied and unoccupied London dwellings, not active offers.",href:"/area-evidence/housing-stock"},
  {title:"Park, community and walking references",period:`Links checked ${AREA_REVIEW}`,date:AREA_REVIEW,live:false,scope:"Small source-linked entries; observation is not a current pavement or facility inspection.",href:"/area-evidence/walking-barriers"},
  {title:"Current journeys and lift availability",period:"Check with TfL shortly before travel",date:null,live:true,scope:"Operator live status. This site does not mirror the feed.",href:"https://tfl.gov.uk/plan-a-journey/using-tfl-go"},
] as const;
