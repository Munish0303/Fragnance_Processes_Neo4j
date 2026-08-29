// =====================================================================
//  Flavour & Fragrance Property Graph  —  DATA
//  Nodes: OdorFamily, Ingredient, Process, Parameter, Equipment
//  Rels : BELONGS_TO, USES, PRODUCES, HAS_PARAMETER, AFFECTS,
//         INTERACTS_WITH, PRECEDES, PERFORMED_ON
//  Idempotent: uses MERGE on stable ids, safe to re-run.
//  Run AFTER 01_schema.cypher.
// =====================================================================

// ---------------------------------------------------------------------
// 1) ODOR FAMILIES
// ---------------------------------------------------------------------
UNWIND [
  {id:'fam_citrus',   name:'Citrus',        description:'Fresh, zesty, hesperidic notes from citrus peel oils.'},
  {id:'fam_floral',   name:'Floral',        description:'Notes reminiscent of flowers - the largest fragrance family.'},
  {id:'fam_woody',    name:'Woody',         description:'Warm, dry, resinous notes from woods and roots.'},
  {id:'fam_herbal',   name:'Herbal',        description:'Aromatic, green, camphoraceous notes from herbs.'},
  {id:'fam_mint',     name:'Mint',          description:'Cooling, fresh minty notes (menthol-type).'},
  {id:'fam_musk',     name:'Musk',          description:'Animalic, warm, diffusive notes - classic fixatives.'},
  {id:'fam_amber',    name:'Amber/Oriental',description:'Sweet, warm, resinous ambery notes.'},
  {id:'fam_green',    name:'Green',         description:'Cut-grass, leafy, sappy notes.'},
  {id:'fam_spicy',    name:'Spicy',         description:'Warm spice notes (clove, cinnamon, pepper).'},
  {id:'fam_gourmand', name:'Gourmand',      description:'Edible, sweet, vanillic/caramellic notes.'},
  {id:'fam_terpene',  name:'Terpene',       description:'Piney, resinous terpenic notes.'}
] AS row
MERGE (f:OdorFamily {id: row.id})
SET f += row;

// ---------------------------------------------------------------------
// 2) INGREDIENTS
//    category: EssentialOil | Absolute | AromaChemical | Solvent |
//              Carrier | WallMaterial | Emulsifier
//    origin  : natural | synthetic | nature-identical | functional
//    volatility: top | middle | base | n/a
// ---------------------------------------------------------------------
UNWIND [
  // --- Essential oils & naturals ---
  {id:'ing_lavender_eo',  name:'Lavender Essential Oil', casNumber:'8000-28-0', category:'EssentialOil', origin:'natural', family:'fam_herbal', odor:'Herbaceous, floral, fresh', volatility:'middle', boilingPoint_C:200.0, ifraRestricted:false},
  {id:'ing_bergamot_eo',  name:'Bergamot Essential Oil', casNumber:'8007-75-8', category:'EssentialOil', origin:'natural', family:'fam_citrus', odor:'Bright, fruity-citrus, floral', volatility:'top', boilingPoint_C:180.0, ifraRestricted:true},
  {id:'ing_orange_eo',    name:'Sweet Orange Oil',       casNumber:'8008-57-9', category:'EssentialOil', origin:'natural', family:'fam_citrus', odor:'Sweet, juicy, citrus', volatility:'top', boilingPoint_C:176.0, ifraRestricted:false},
  {id:'ing_peppermint_eo',name:'Peppermint Oil',         casNumber:'8006-90-4', category:'EssentialOil', origin:'natural', family:'fam_mint',   odor:'Cooling, fresh, minty', volatility:'top', boilingPoint_C:215.0, ifraRestricted:false},
  {id:'ing_citronella_eo',name:'Citronella Oil',         casNumber:'8000-29-1', category:'EssentialOil', origin:'natural', family:'fam_citrus', odor:'Fresh, lemony, rosy', volatility:'top', boilingPoint_C:220.0, ifraRestricted:false},
  {id:'ing_sandalwood_eo',name:'Sandalwood Oil',         casNumber:'8006-87-9', category:'EssentialOil', origin:'natural', family:'fam_woody',  odor:'Creamy, soft, woody', volatility:'base', boilingPoint_C:300.0, ifraRestricted:false},
  {id:'ing_patchouli_eo', name:'Patchouli Oil',          casNumber:'8014-09-3', category:'EssentialOil', origin:'natural', family:'fam_woody',  odor:'Earthy, woody, camphoraceous', volatility:'base', boilingPoint_C:290.0, ifraRestricted:false},
  {id:'ing_vetiver_eo',   name:'Vetiver Oil',            casNumber:'8016-96-4', category:'EssentialOil', origin:'natural', family:'fam_woody',  odor:'Smoky, earthy, rooty', volatility:'base', boilingPoint_C:295.0, ifraRestricted:false},
  {id:'ing_rose_absolute',name:'Rose Absolute',          casNumber:'8007-01-0', category:'Absolute',     origin:'natural', family:'fam_floral', odor:'Rich, deep, honeyed rose', volatility:'middle', boilingPoint_C:250.0, ifraRestricted:false},
  {id:'ing_jasmine_abs',  name:'Jasmine Absolute',       casNumber:'8022-96-6', category:'Absolute',     origin:'natural', family:'fam_floral', odor:'Warm, indolic, floral', volatility:'base', boilingPoint_C:260.0, ifraRestricted:false},

  // --- Aroma chemicals / isolates ---
  {id:'ing_linalool',     name:'Linalool',               casNumber:'78-70-6',   category:'AromaChemical', origin:'nature-identical', family:'fam_floral', odor:'Fresh, floral, woody', volatility:'middle', boilingPoint_C:198.0, molecularWeight:154.25, ifraRestricted:true},
  {id:'ing_limonene',     name:'Limonene',               casNumber:'138-86-3',  category:'AromaChemical', origin:'nature-identical', family:'fam_citrus', odor:'Fresh orange-citrus', volatility:'top', boilingPoint_C:176.0, molecularWeight:136.24, ifraRestricted:true},
  {id:'ing_vanillin',     name:'Vanillin',               casNumber:'121-33-5',  category:'AromaChemical', origin:'nature-identical', family:'fam_gourmand', odor:'Sweet, creamy, vanilla', volatility:'base', boilingPoint_C:285.0, molecularWeight:152.15, ifraRestricted:false},
  {id:'ing_benzyl_acetate',name:'Benzyl Acetate',        casNumber:'140-11-4',  category:'AromaChemical', origin:'nature-identical', family:'fam_floral', odor:'Sweet, jasmine-floral, fruity', volatility:'middle', boilingPoint_C:213.0, molecularWeight:150.17, ifraRestricted:false},
  {id:'ing_geraniol',     name:'Geraniol',               casNumber:'106-24-1',  category:'AromaChemical', origin:'nature-identical', family:'fam_floral', odor:'Sweet, rosy, floral', volatility:'middle', boilingPoint_C:230.0, molecularWeight:154.25, ifraRestricted:true},
  {id:'ing_citral',       name:'Citral',                 casNumber:'5392-40-5', category:'AromaChemical', origin:'nature-identical', family:'fam_citrus', odor:'Strong lemon', volatility:'top', boilingPoint_C:229.0, molecularWeight:152.23, ifraRestricted:true},
  {id:'ing_eugenol',      name:'Eugenol',                casNumber:'97-53-0',   category:'AromaChemical', origin:'nature-identical', family:'fam_spicy',  odor:'Warm, spicy, clove', volatility:'base', boilingPoint_C:254.0, molecularWeight:164.20, ifraRestricted:true},
  {id:'ing_iso_e_super',  name:'Iso E Super',            casNumber:'54464-57-2',category:'AromaChemical', origin:'synthetic', family:'fam_woody', odor:'Smooth, woody, ambery, velvety', volatility:'base', boilingPoint_C:305.0, molecularWeight:234.38, ifraRestricted:false},
  {id:'ing_hedione',      name:'Hedione',                casNumber:'24851-98-7',category:'AromaChemical', origin:'synthetic', family:'fam_floral', odor:'Radiant jasmine, magnolia', volatility:'middle', boilingPoint_C:300.0, molecularWeight:226.31, ifraRestricted:false},
  {id:'ing_galaxolide',   name:'Galaxolide',             casNumber:'1222-05-5', category:'AromaChemical', origin:'synthetic', family:'fam_musk', odor:'Sweet, clean, powdery musk', volatility:'base', boilingPoint_C:325.0, molecularWeight:258.40, ifraRestricted:true},
  {id:'ing_coumarin',     name:'Coumarin',               casNumber:'91-64-5',   category:'AromaChemical', origin:'nature-identical', family:'fam_gourmand', odor:'Sweet, hay, tonka', volatility:'base', boilingPoint_C:301.0, molecularWeight:146.14, ifraRestricted:true},
  {id:'ing_ambroxide',    name:'Ambroxide',              casNumber:'6790-58-5', category:'AromaChemical', origin:'synthetic', family:'fam_amber', odor:'Warm, ambery, woody, musky', volatility:'base', boilingPoint_C:290.0, molecularWeight:236.39, ifraRestricted:false},
  {id:'ing_muscone',      name:'Muscone',                casNumber:'541-91-3',  category:'AromaChemical', origin:'nature-identical', family:'fam_musk', odor:'Warm, animalic, sophisticated musk', volatility:'base', boilingPoint_C:330.0, molecularWeight:238.41, ifraRestricted:false},
  {id:'ing_civetone',     name:'Civetone',               casNumber:'542-46-1',  category:'AromaChemical', origin:'nature-identical', family:'fam_musk', odor:'Animalic, warm, radiant', volatility:'base', boilingPoint_C:342.0, molecularWeight:250.42, ifraRestricted:false},
  {id:'ing_menthol',      name:'Menthol',                casNumber:'89-78-1',   category:'AromaChemical', origin:'nature-identical', family:'fam_mint', odor:'Cooling, minty, fresh', volatility:'middle', boilingPoint_C:212.0, molecularWeight:156.27, ifraRestricted:false},
  {id:'ing_alpha_pinene', name:'Alpha-Pinene',           casNumber:'80-56-8',   category:'AromaChemical', origin:'nature-identical', family:'fam_terpene', odor:'Fresh, pine, resinous', volatility:'top', boilingPoint_C:155.0, molecularWeight:136.23, ifraRestricted:false},
  {id:'ing_ethyl_maltol', name:'Ethyl Maltol',           casNumber:'4940-11-8', category:'AromaChemical', origin:'synthetic', family:'fam_gourmand', odor:'Sweet, caramel, cotton-candy', volatility:'base', boilingPoint_C:161.0, molecularWeight:140.14, ifraRestricted:false},
  {id:'ing_cis3hexenol',  name:'cis-3-Hexen-1-ol',       casNumber:'928-96-1',  category:'AromaChemical', origin:'nature-identical', family:'fam_green', odor:'Intense fresh-cut grass, leafy', volatility:'top', boilingPoint_C:157.0, molecularWeight:100.16, ifraRestricted:false},

  // --- Solvents / carriers (functional, non-odorant) ---
  {id:'ing_ethanol',      name:'Ethanol',                casNumber:'64-17-5',   category:'Solvent', origin:'functional', volatility:'n/a', boilingPoint_C:78.4, molecularWeight:46.07, ifraRestricted:false},
  {id:'ing_dpg',          name:'Dipropylene Glycol',     casNumber:'25265-71-8',category:'Solvent', origin:'functional', volatility:'n/a', boilingPoint_C:232.0, molecularWeight:134.17, ifraRestricted:false},
  {id:'ing_ppg',          name:'Propylene Glycol',       casNumber:'57-55-6',   category:'Carrier', origin:'functional', volatility:'n/a', boilingPoint_C:188.0, molecularWeight:76.09, ifraRestricted:false},
  {id:'ing_ipm',          name:'Isopropyl Myristate',    casNumber:'110-27-0',  category:'Solvent', origin:'functional', volatility:'n/a', boilingPoint_C:315.0, molecularWeight:270.45, ifraRestricted:false},
  {id:'ing_triethyl_citrate',name:'Triethyl Citrate',    casNumber:'77-93-0',   category:'Solvent', origin:'functional', volatility:'n/a', boilingPoint_C:294.0, molecularWeight:276.28, ifraRestricted:false},
  {id:'ing_hexane',       name:'n-Hexane',               casNumber:'110-54-3',  category:'Solvent', origin:'functional', volatility:'n/a', boilingPoint_C:69.0, molecularWeight:86.18, ifraRestricted:false},
  {id:'ing_co2',          name:'Carbon Dioxide (supercritical)', casNumber:'124-38-9', category:'Solvent', origin:'functional', volatility:'n/a', boilingPoint_C:-78.5, molecularWeight:44.01, ifraRestricted:false},

  // --- Encapsulation wall materials / emulsifiers ---
  {id:'ing_maltodextrin', name:'Maltodextrin',           casNumber:'9050-36-6', category:'WallMaterial', origin:'functional', volatility:'n/a', ifraRestricted:false},
  {id:'ing_gum_arabic',   name:'Gum Arabic',             casNumber:'9000-01-5', category:'Emulsifier',   origin:'functional', volatility:'n/a', ifraRestricted:false},
  {id:'ing_beta_cd',      name:'Beta-Cyclodextrin',      casNumber:'7585-39-9', category:'WallMaterial', origin:'functional', volatility:'n/a', ifraRestricted:false},
  {id:'ing_gelatin',      name:'Gelatin',                casNumber:'9000-70-8', category:'WallMaterial', origin:'functional', volatility:'n/a', ifraRestricted:false},
  {id:'ing_mod_starch',   name:'OSA Modified Starch',    casNumber:'66829-29-6',category:'Emulsifier',   origin:'functional', volatility:'n/a', ifraRestricted:false},
  {id:'ing_whey_protein', name:'Whey Protein Isolate',   casNumber:'92129-90-3',category:'Emulsifier',   origin:'functional', volatility:'n/a', ifraRestricted:false}
] AS row
MERGE (i:Ingredient {id: row.id})
SET i.name=row.name, i.casNumber=row.casNumber, i.category=row.category,
    i.origin=row.origin, i.odor=row.odor, i.volatility=row.volatility,
    i.boilingPoint_C=row.boilingPoint_C, i.molecularWeight=row.molecularWeight,
    i.ifraRestricted=row.ifraRestricted
WITH i, row WHERE row.family IS NOT NULL
MATCH (f:OdorFamily {id: row.family})
MERGE (i)-[:BELONGS_TO]->(f);

// ---------------------------------------------------------------------
// 3) PROCESSES
//    category: Extraction | Separation | Formulation | Encapsulation
// ---------------------------------------------------------------------
UNWIND [
  {id:'proc_steam_distillation', name:'Steam Distillation',            category:'Extraction',   description:'Steam vaporises volatile oils from plant material - oil condensed and separated from water.'},
  {id:'proc_hydrodistillation',  name:'Hydrodistillation',             category:'Extraction',   description:'Plant material immersed in boiling water - suited to powders and delicate flowers.'},
  {id:'proc_solvent_extraction', name:'Solvent Extraction',            category:'Extraction',   description:'Non-polar solvent (e.g. hexane) dissolves aromatics to yield a concrete.'},
  {id:'proc_absolute_prod',      name:'Absolute Production',           category:'Extraction',   description:'Ethanol washing of a concrete, chilled and filtered to remove waxes, then ethanol removed.'},
  {id:'proc_sfe',                name:'Supercritical CO2 Extraction',  category:'Extraction',   description:'Supercritical CO2 as a tunable solvent for high-purity, solvent-free extracts.'},
  {id:'proc_expression',         name:'Cold Pressing / Expression',    category:'Extraction',   description:'Mechanical cold pressing of citrus peel to release essential oil without heat.'},
  {id:'proc_fractional_distillation', name:'Fractional Distillation',  category:'Separation',   description:'Separates a mixture into fractions by boiling point using a fractionating column.'},
  {id:'proc_molecular_distillation',  name:'Molecular Distillation',   category:'Separation',   description:'Short-path distillation under high vacuum - brief heat exposure for heat-sensitive isolates.'},
  {id:'proc_compounding',        name:'Compounding / Blending',        category:'Formulation',  description:'Weighing and blending raw materials per a formula to build a fragrance or flavour.'},
  {id:'proc_maturation',         name:'Maturation / Aging',            category:'Formulation',  description:'Controlled resting of a compound so components equilibrate and harmonise.'},
  {id:'proc_emulsification',     name:'Emulsification / Homogenisation',category:'Formulation', description:'High-shear dispersion of flavour oil in a carrier solution to form a fine emulsion.'},
  {id:'proc_spray_drying',       name:'Spray Drying',                  category:'Encapsulation',description:'Emulsion atomised into hot air, drying to a free-flowing encapsulated powder.'},
  {id:'proc_coacervation',       name:'Complex Coacervation',          category:'Encapsulation',description:'Oppositely charged polymers deposit a shell around oil droplets to form microcapsules.'},
  {id:'proc_spray_chilling',     name:'Spray Chilling',                category:'Encapsulation',description:'Molten lipid + active atomised into cold air, congealing into encapsulated beads.'}
] AS row
MERGE (p:Process {id: row.id})
SET p += row;

// Typical manufacturing sequence (workflow edges)
UNWIND [
  {a:'proc_solvent_extraction', b:'proc_absolute_prod'},
  {a:'proc_steam_distillation', b:'proc_fractional_distillation'},
  {a:'proc_fractional_distillation', b:'proc_molecular_distillation'},
  {a:'proc_compounding', b:'proc_maturation'},
  {a:'proc_compounding', b:'proc_emulsification'},
  {a:'proc_emulsification', b:'proc_spray_drying'},
  {a:'proc_emulsification', b:'proc_coacervation'}
] AS row
MATCH (a:Process {id:row.a}), (b:Process {id:row.b})
MERGE (a)-[:PRECEDES]->(b);

// ---------------------------------------------------------------------
// 4) EQUIPMENT
// ---------------------------------------------------------------------
UNWIND [
  {id:'eq_still',        name:'Distillation Still',        type:'Extraction vessel'},
  {id:'eq_sfe_vessel',   name:'Supercritical CO2 Extractor',type:'High-pressure vessel'},
  {id:'eq_column',       name:'Fractionating Column',      type:'Separation column'},
  {id:'eq_shortpath',    name:'Short-path Evaporator',     type:'Molecular still'},
  {id:'eq_press',        name:'Cold Press (Scarifier)',    type:'Mechanical press'},
  {id:'eq_mixing_vessel',name:'Jacketed Mixing Vessel',    type:'Blending tank'},
  {id:'eq_homogeniser',  name:'High-pressure Homogeniser', type:'Emulsification'},
  {id:'eq_spray_dryer',  name:'Spray Dryer',               type:'Drying chamber'}
] AS row
MERGE (e:Equipment {id: row.id})
SET e += row;

UNWIND [
  {p:'proc_steam_distillation', e:'eq_still'},
  {p:'proc_hydrodistillation',  e:'eq_still'},
  {p:'proc_sfe',                e:'eq_sfe_vessel'},
  {p:'proc_fractional_distillation', e:'eq_column'},
  {p:'proc_molecular_distillation',  e:'eq_shortpath'},
  {p:'proc_expression',         e:'eq_press'},
  {p:'proc_compounding',        e:'eq_mixing_vessel'},
  {p:'proc_emulsification',     e:'eq_homogeniser'},
  {p:'proc_spray_drying',       e:'eq_spray_dryer'}
] AS row
MATCH (p:Process {id:row.p}), (e:Equipment {id:row.e})
MERGE (p)-[:PERFORMED_ON]->(e);

// ---------------------------------------------------------------------
// 5) PARAMETERS
// ---------------------------------------------------------------------
UNWIND [
  {id:'param_temperature', name:'Temperature',            unit:'degC',  dataType:'float'},
  {id:'param_pressure',    name:'Pressure',               unit:'MPa',   dataType:'float'},
  {id:'param_time',        name:'Process Time',           unit:'min',   dataType:'float'},
  {id:'param_ph',          name:'pH',                     unit:'pH',    dataType:'float'},
  {id:'param_solvent_ratio',name:'Solvent-to-Material Ratio',unit:'w/w',dataType:'float'},
  {id:'param_co2_flow',    name:'CO2 Flow Rate',          unit:'L/h',   dataType:'float'},
  {id:'param_reflux_ratio',name:'Reflux Ratio',           unit:'ratio', dataType:'float'},
  {id:'param_vacuum',      name:'Vacuum Level',           unit:'mbar',  dataType:'float'},
  {id:'param_inlet_temp',  name:'Inlet Air Temperature',  unit:'degC',  dataType:'float'},
  {id:'param_outlet_temp', name:'Outlet Air Temperature', unit:'degC',  dataType:'float'},
  {id:'param_feed_rate',   name:'Feed Rate',              unit:'mL/min',dataType:'float'},
  {id:'param_atomization', name:'Atomisation Pressure',   unit:'bar',   dataType:'float'},
  {id:'param_solids',      name:'Emulsion Solids Content',unit:'pct',   dataType:'float'},
  {id:'param_particle_size',name:'Droplet/Particle Size', unit:'um',    dataType:'float'},
  {id:'param_agitation',   name:'Agitation Speed',        unit:'rpm',   dataType:'float'},
  {id:'param_core_wall',   name:'Core-to-Wall Ratio',     unit:'ratio', dataType:'float'}
] AS row
MERGE (p:Parameter {id: row.id})
SET p += row;

// ---------------------------------------------------------------------
// 6) PROCESS --HAS_PARAMETER--> PARAMETER  (with operating windows)
//    rel props: minValue, maxValue, optimalValue, unit, criticality
// ---------------------------------------------------------------------
UNWIND [
  // Steam distillation (near-atmospheric, ~100 degC)
  {p:'proc_steam_distillation', par:'param_temperature', mn:95.0,  mx:105.0, opt:100.0, unit:'degC', crit:'high'},
  {p:'proc_steam_distillation', par:'param_pressure',    mn:0.101, mx:0.150, opt:0.101, unit:'MPa', crit:'medium'},
  {p:'proc_steam_distillation', par:'param_time',        mn:60.0,  mx:240.0, opt:120.0, unit:'min', crit:'medium'},

  // Hydrodistillation
  {p:'proc_hydrodistillation',  par:'param_temperature', mn:98.0,  mx:100.0, opt:100.0, unit:'degC', crit:'high'},
  {p:'proc_hydrodistillation',  par:'param_time',        mn:120.0, mx:360.0, opt:180.0, unit:'min', crit:'medium'},

  // Solvent extraction
  {p:'proc_solvent_extraction', par:'param_temperature', mn:20.0,  mx:60.0,  opt:50.0,  unit:'degC', crit:'medium'},
  {p:'proc_solvent_extraction', par:'param_solvent_ratio',mn:3.0,  mx:10.0,  opt:5.0,   unit:'w/w',  crit:'high'},
  {p:'proc_solvent_extraction', par:'param_time',        mn:30.0,  mx:120.0, opt:60.0,  unit:'min',  crit:'low'},

  // Supercritical CO2 extraction (grounded on cited studies: 25 MPa, 35 degC, 120 min, 18 L/h)
  {p:'proc_sfe', par:'param_pressure',    mn:10.0, mx:35.0,  opt:25.0,  unit:'MPa',  crit:'high'},
  {p:'proc_sfe', par:'param_temperature', mn:31.1, mx:80.0,  opt:40.0,  unit:'degC', crit:'high'},
  {p:'proc_sfe', par:'param_co2_flow',    mn:10.0, mx:25.0,  opt:18.0,  unit:'L/h',  crit:'medium'},
  {p:'proc_sfe', par:'param_time',        mn:60.0, mx:240.0, opt:120.0, unit:'min',  crit:'medium'},

  // Fractional distillation
  {p:'proc_fractional_distillation', par:'param_temperature',  mn:80.0, mx:250.0, opt:180.0, unit:'degC', crit:'high'},
  {p:'proc_fractional_distillation', par:'param_reflux_ratio', mn:1.0,  mx:10.0,  opt:5.0,   unit:'ratio',crit:'high'},
  {p:'proc_fractional_distillation', par:'param_vacuum',       mn:1.0,  mx:100.0, opt:20.0,  unit:'mbar', crit:'medium'},

  // Molecular distillation (high vacuum, short residence)
  {p:'proc_molecular_distillation', par:'param_vacuum',      mn:0.001, mx:0.1,  opt:0.01, unit:'mbar', crit:'high'},
  {p:'proc_molecular_distillation', par:'param_temperature', mn:80.0,  mx:200.0,opt:140.0,unit:'degC', crit:'high'},

  // Compounding
  {p:'proc_compounding', par:'param_temperature', mn:18.0, mx:30.0, opt:22.0, unit:'degC', crit:'low'},
  {p:'proc_compounding', par:'param_agitation',   mn:50.0, mx:400.0,opt:150.0,unit:'rpm', crit:'medium'},

  // Maturation
  {p:'proc_maturation', par:'param_temperature', mn:15.0, mx:25.0, opt:20.0, unit:'degC', crit:'medium'},
  {p:'proc_maturation', par:'param_time',        mn:1440.0, mx:43200.0, opt:10080.0, unit:'min', crit:'medium'},

  // Emulsification
  {p:'proc_emulsification', par:'param_agitation',     mn:2000.0, mx:10000.0, opt:6000.0, unit:'rpm', crit:'high'},
  {p:'proc_emulsification', par:'param_particle_size', mn:0.2,    mx:2.0,     opt:0.5,    unit:'um',  crit:'high'},
  {p:'proc_emulsification', par:'param_solids',        mn:20.0,   mx:50.0,    opt:40.0,   unit:'pct', crit:'medium'},

  // Spray drying (grounded: inlet 160-220, outlet 70-100 degC)
  {p:'proc_spray_drying', par:'param_inlet_temp',  mn:160.0, mx:220.0, opt:180.0, unit:'degC', crit:'high'},
  {p:'proc_spray_drying', par:'param_outlet_temp', mn:70.0,  mx:100.0, opt:85.0,  unit:'degC', crit:'high'},
  {p:'proc_spray_drying', par:'param_feed_rate',   mn:5.0,   mx:50.0,  opt:20.0,  unit:'mL/min',crit:'medium'},
  {p:'proc_spray_drying', par:'param_atomization', mn:1.0,   mx:6.0,   opt:3.0,   unit:'bar',  crit:'medium'},
  {p:'proc_spray_drying', par:'param_solids',      mn:20.0,  mx:50.0,  opt:40.0,  unit:'pct',  crit:'high'},

  // Coacervation
  {p:'proc_coacervation', par:'param_ph',          mn:3.5, mx:5.0,  opt:4.5,  unit:'pH',   crit:'high'},
  {p:'proc_coacervation', par:'param_temperature', mn:40.0,mx:60.0, opt:50.0, unit:'degC', crit:'high'},
  {p:'proc_coacervation', par:'param_core_wall',   mn:0.5, mx:2.0,  opt:1.0,  unit:'ratio',crit:'medium'},

  // Spray chilling
  {p:'proc_spray_chilling', par:'param_temperature', mn:-10.0, mx:15.0, opt:5.0, unit:'degC', crit:'high'},
  {p:'proc_spray_chilling', par:'param_atomization', mn:1.0,   mx:5.0,  opt:2.5, unit:'bar', crit:'medium'}
] AS row
MATCH (p:Process {id:row.p}), (par:Parameter {id:row.par})
MERGE (p)-[r:HAS_PARAMETER]->(par)
SET r.minValue=row.mn, r.maxValue=row.mx, r.optimalValue=row.opt,
    r.unit=row.unit, r.criticality=row.crit;

// ---------------------------------------------------------------------
// 7) PROCESS --USES--> INGREDIENT (feedstock / solvent / wall material)
//    rel props: role, typicalPercent
// ---------------------------------------------------------------------
UNWIND [
  {p:'proc_solvent_extraction', i:'ing_hexane',    role:'solvent',      pct:80.0},
  {p:'proc_absolute_prod',      i:'ing_ethanol',   role:'solvent',      pct:90.0},
  {p:'proc_sfe',                i:'ing_co2',        role:'solvent',      pct:95.0},

  // Compounding a citrus-floral accord
  {p:'proc_compounding', i:'ing_bergamot_eo', role:'top_note',    pct:15.0},
  {p:'proc_compounding', i:'ing_limonene',    role:'top_note',    pct:8.0},
  {p:'proc_compounding', i:'ing_linalool',    role:'heart_note',  pct:10.0},
  {p:'proc_compounding', i:'ing_hedione',     role:'heart_note',  pct:12.0},
  {p:'proc_compounding', i:'ing_rose_absolute',role:'heart_note', pct:5.0},
  {p:'proc_compounding', i:'ing_iso_e_super', role:'base_note',   pct:15.0},
  {p:'proc_compounding', i:'ing_galaxolide',  role:'base_note',   pct:10.0},
  {p:'proc_compounding', i:'ing_ambroxide',   role:'fixative',    pct:3.0},
  {p:'proc_compounding', i:'ing_ethanol',     role:'solvent',     pct:20.0},

  // Emulsification / spray drying of a flavour
  {p:'proc_emulsification', i:'ing_orange_eo',    role:'flavour_oil', pct:20.0},
  {p:'proc_emulsification', i:'ing_gum_arabic',   role:'emulsifier',  pct:15.0},
  {p:'proc_emulsification', i:'ing_maltodextrin', role:'carrier',     pct:25.0},
  {p:'proc_spray_drying',   i:'ing_maltodextrin', role:'wall_material',pct:60.0},
  {p:'proc_spray_drying',   i:'ing_mod_starch',   role:'wall_material',pct:10.0},

  // Coacervation
  {p:'proc_coacervation', i:'ing_gelatin',    role:'wall_material', pct:5.0},
  {p:'proc_coacervation', i:'ing_gum_arabic', role:'wall_material', pct:5.0},
  {p:'proc_coacervation', i:'ing_peppermint_eo',role:'core',        pct:20.0}
] AS row
MATCH (p:Process {id:row.p}), (i:Ingredient {id:row.i})
MERGE (p)-[r:USES]->(i)
SET r.role=row.role, r.typicalPercent=row.pct;

// ---------------------------------------------------------------------
// 8) PROCESS --PRODUCES--> INGREDIENT (output material)
//    rel props: typicalYieldPercent
// ---------------------------------------------------------------------
UNWIND [
  {p:'proc_steam_distillation', i:'ing_lavender_eo',  y:0.8},
  {p:'proc_steam_distillation', i:'ing_peppermint_eo',y:1.2},
  {p:'proc_hydrodistillation',  i:'ing_citronella_eo',y:0.7},
  {p:'proc_expression',         i:'ing_orange_eo',    y:0.5},
  {p:'proc_expression',         i:'ing_bergamot_eo',  y:0.5},
  {p:'proc_solvent_extraction', i:'ing_jasmine_abs',  y:0.1},
  {p:'proc_absolute_prod',      i:'ing_rose_absolute',y:0.02},
  {p:'proc_sfe',                i:'ing_vetiver_eo',   y:2.5},
  {p:'proc_fractional_distillation', i:'ing_linalool',y:35.0},
  {p:'proc_molecular_distillation',  i:'ing_vanillin',y:60.0}
] AS row
MATCH (p:Process {id:row.p}), (i:Ingredient {id:row.i})
MERGE (p)-[r:PRODUCES]->(i)
SET r.typicalYieldPercent = row.y;

// ---------------------------------------------------------------------
// 9) PARAMETER --AFFECTS--> {Process | Ingredient}  (causal effects)
//    rel props: target (yield|quality|stability|degradation),
//               direction (positive|negative|nonlinear), note
// ---------------------------------------------------------------------
// Parameter -> Process effects
UNWIND [
  {par:'param_pressure',    t:'proc_sfe', target:'yield',   dir:'positive',  note:'Higher CO2 density raises solvating power and extract yield.'},
  {par:'param_temperature', t:'proc_sfe', target:'quality', dir:'nonlinear', note:'Raises volatility but lowers CO2 density - optimum depends on solute.'},
  {par:'param_co2_flow',    t:'proc_sfe', target:'yield',   dir:'positive',  note:'Faster solvent renewal improves mass transfer up to a plateau.'},
  {par:'param_pressure',    t:'proc_steam_distillation', target:'yield', dir:'positive', note:'Higher steam pressure speeds and completes distillation.'},
  {par:'param_temperature', t:'proc_steam_distillation', target:'quality',dir:'negative', note:'Excess heat degrades delicate notes - keep as low as feasible.'},
  {par:'param_reflux_ratio',t:'proc_fractional_distillation', target:'quality', dir:'positive', note:'Higher reflux sharpens separation (purity) at cost of throughput.'},
  {par:'param_solvent_ratio',t:'proc_solvent_extraction', target:'yield', dir:'positive', note:'More solvent extracts more aromatics up to saturation.'},
  {par:'param_inlet_temp',  t:'proc_spray_drying', target:'yield',       dir:'positive', note:'Higher inlet temp improves drying efficiency and powder recovery.'},
  {par:'param_outlet_temp', t:'proc_spray_drying', target:'stability',   dir:'negative', note:'Excess outlet temp volatilises aroma and lowers retention.'},
  {par:'param_particle_size',t:'proc_emulsification', target:'stability',dir:'negative', note:'Smaller droplets give more stable emulsions and higher retention.'},
  {par:'param_ph',          t:'proc_coacervation', target:'yield',       dir:'nonlinear',note:'Coacervation only occurs in a narrow pH window (~4.5).'}
] AS row
MATCH (par:Parameter {id:row.par}), (t:Process {id:row.t})
MERGE (par)-[r:AFFECTS]->(t)
SET r.target=row.target, r.direction=row.dir, r.note=row.note;

// Parameter -> Ingredient effects (heat sensitivity, degradation)
UNWIND [
  {par:'param_temperature', t:'ing_citral',  target:'degradation', dir:'positive', note:'Citral degrades / oxidises readily above ~40 degC.'},
  {par:'param_temperature', t:'ing_linalool', target:'degradation',dir:'positive', note:'Prone to oxidation on heat/air exposure, forming sensitisers.'},
  {par:'param_temperature', t:'ing_orange_eo',target:'stability',   dir:'negative', note:'Limonene-rich oils oxidise - heat accelerates off-notes.'}
] AS row
MATCH (par:Parameter {id:row.par}), (t:Ingredient {id:row.t})
MERGE (par)-[r:AFFECTS]->(t)
SET r.target=row.target, r.direction=row.dir, r.note=row.note;

// ---------------------------------------------------------------------
// 10) INGREDIENT --INTERACTS_WITH--> INGREDIENT  (the core interactions)
//     rel props: interactionType (synergy | fixative | incompatibility |
//                masking | solubilises | blends_well), strength, note
//     Modelled as directed edges - query undirected when symmetry applies.
// ---------------------------------------------------------------------
UNWIND [
  // Fixatives lowering volatility of lighter notes (odor longevity)
  {a:'ing_ambroxide', b:'ing_bergamot_eo', type:'fixative', s:'strong', note:'Ambroxide anchors volatile citrus top notes, extending longevity.'},
  {a:'ing_galaxolide',b:'ing_limonene',    type:'fixative', s:'medium', note:'Musk fixative slows evaporation of light terpenes.'},
  {a:'ing_muscone',   b:'ing_rose_absolute',type:'fixative',s:'strong', note:'Animalic musk fixes and rounds floral heart.'},
  {a:'ing_iso_e_super',b:'ing_hedione',    type:'fixative', s:'medium', note:'Woody-ambery substantivity supports radiant jasmine note.'},
  {a:'ing_triethyl_citrate',b:'ing_citral',type:'fixative', s:'medium', note:'High-boiling solvent depresses vapour pressure of citral.'},

  // Synergy (perceived odor enhanced beyond additive)
  {a:'ing_hedione',   b:'ing_rose_absolute',type:'synergy', s:'strong', note:'Hedione amplifies and diffuses natural rose character.'},
  {a:'ing_vanillin',  b:'ing_coumarin',     type:'synergy', s:'strong', note:'Classic sweet gourmand accord - mutual reinforcement.'},
  {a:'ing_linalool',  b:'ing_bergamot_eo',  type:'synergy', s:'medium', note:'Linalool naturally present in bergamot - reinforces freshness.'},
  {a:'ing_eugenol',   b:'ing_vanillin',     type:'synergy', s:'medium', note:'Spicy-balsamic pairing typical of oriental accords.'},

  // Blends well (harmonious)
  {a:'ing_sandalwood_eo',b:'ing_rose_absolute',type:'blends_well', s:'strong', note:'Creamy woods support and prolong rose.'},
  {a:'ing_patchouli_eo', b:'ing_vetiver_eo',   type:'blends_well', s:'medium', note:'Earthy-woody base accord (chypre-type).'},
  {a:'ing_bergamot_eo',  b:'ing_jasmine_abs',  type:'blends_well', s:'strong', note:'Citrus-floral bridge - foundation of many fine fragrances.'},

  // Masking / modification
  {a:'ing_ethyl_maltol', b:'ing_menthol',      type:'masking', s:'medium', note:'Sweet note softens harsh cooling edge of menthol.'},

  // Solubilises (functional carrier interaction)
  {a:'ing_ethanol', b:'ing_rose_absolute', type:'solubilises', s:'strong', note:'Ethanol dissolves absolute for a clear alcoholic fragrance.'},
  {a:'ing_dpg',     b:'ing_galaxolide',    type:'solubilises', s:'medium', note:'DPG carries and dilutes musk without odour of its own.'},

  // Incompatibility (destabilising)
  {a:'ing_citral',  b:'ing_eugenol',       type:'incompatibility', s:'medium', note:'Aldehyde + phenol can discolour/Schiff-base over time.'}
] AS row
MATCH (a:Ingredient {id:row.a}), (b:Ingredient {id:row.b})
MERGE (a)-[r:INTERACTS_WITH {interactionType: row.type}]->(b)
SET r.strength=row.s, r.note=row.note;

// ---------------------------------------------------------------------
// Done. Quick counts.
// ---------------------------------------------------------------------
MATCH (n) RETURN labels(n)[0] AS label, count(*) AS nodes ORDER BY label;
