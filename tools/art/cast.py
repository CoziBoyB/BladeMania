"""Every chibi in the game, one spec each. Edit a spec and run build_chibis.py to regenerate.
ids match the ids in assets/index.json. All keyword options are documented in chibi.py's ch()."""
from chibi import *
NAVY='#2e4078'; CRIM='#9a2c34'; BONE='#e4dac2'; TEAL='#24706f'; HW='#eef2f5'; SKY='#7cc8f4'
CAST={
 # ---- leads
 'throne_prelate_marrow':      dict(name='Prelate Ossian Marrow',sk='#e8b898',hs='bald',hat='mitre',hatc=BONE,hat2=GOLD,outfit='robe',coat=CRIM,trim=GOLD,eyes='half',mouth='flat',blush=False,weapon='staff',x=('beard',)),
 'warden_ilse_varr':           dict(name='Warden Ilse Varr',sk='#d4a07c',hair='#1c3a40',hs='long',outfit='longcoat',coat=TEAL,trim='#c9a24a',shirt='#d9e8e4',iris='#3fd0c4',mouth='flat',weapon='trident',x=('veins','brows')),
 'charter_commodore_hale':     dict(name='Commodore Rennick Hale',hs='ponytail',hat='tricorn',hatc='#262434',coat=NAVY,iris='#3f7fd0',mouth='smirk',weapon='cutlass',glove='#7c4a2c',x=('epaulettes','brows','scar')),
 'halcyon_emissary':           dict(name='The Emissary',hat='mask',hatc=HW,hat2='#9fe6ff',outfit='robe',coat=HW,trim=SKY,face=False,hs='none',cape='#c8d8e4'),
 # ---- Sunken Throne
 'throne_tithe_collector_brann':dict(name='Tithe-Collector Brann',sk='#e8b898',hs='bald',outfit='suit',coat='#2a2630',shirt='#f2ece0',eyes='half',iris='#6a5040',mouth='sneer',blush=False,weapon='ledger',x=('monocle','moustache','furrow')),
 'throne_sister_mireille':     dict(name='Sister Mireille',sk='#f4caa8',hs='none',hat='veil',hatc='#f2eadc',hat2=CRIM,outfit='robe',coat='#f2eadc',trim=CRIM,eyes='wide',iris='#4aa06a',mouth='open',x=('freckles',)),
 'throne_ser_odo':             dict(name='Ser Odo',sk='#b67c52',hat='helmet',hatc='#a7b0bb',hat2=CRIM,outfit='armor',trim=CRIM,pants='#4a4a56',boot='#5a5a66',iris='#5a3a2a',mouth='flat',blush=False,weapon='spear',x=('stubble','furrow'),cape=CRIM),
 'throne_inquisitor_vashti':   dict(name='Inkquisitor Vashti',sk='#7a4e34',hs='none',hat='hood',hatc=CRIM,outfit='robe',coat=CRIM,trim=GOLD,eyes='half',iris='#f0c040',mouth='flat',blush=False,weapon='lantern',x=('earring',)),
 'throne_old_tamsin':          dict(name='Old Tamsin',sk='#8a5a3a',hair='#d8d2c6',hs='curly',hat='scarf',hatc='#6a6258',hat2='#8a7a5a',outfit='robe',coat='#7a6a52',trim='#5a6a7a',eyes='half',iris='#4a3a2a',mouth='smile',blush=False,weapon='cane',x=('wrinkles',)),
 # ---- Tidewardens
 'wardens_apprentice_kio':     dict(name='Apprentice Kio',sk='#cf9e7a',hair='#1e2a30',hs='spiky',outfit='longcoat',coat=TEAL,trim='#c9a24a',shirt='#d9e8e4',eyes='wide',iris='#3fd0c4',mouth='open',weapon='pin',x=('veins',)),
 'wardens_harbourmaster_greaves':dict(name='Harbourmaster Greaves',sk='#dca880',hair='#9a8a7a',hs='short',hat='cap',hatc='#1f3a4a',hat2=GOLD,outfit='longcoat',coat='#1f3a4a',trim='#c9a24a',iris='#4b6a8a',mouth='flat',blush=False,weapon='lantern',x=('beard','pipe','brows')),
 'wardens_marla_brine':        dict(name='Marla Brine',sk='#b67c52',hair='#5a2a1a',hs='curly',hat='scarf',hatc='#a8303a',hat2='#e8c860',outfit='apron',coat='#5a6a5a',shirt='#e4dcc6',iris='#3a2a1a',mouth='open',weapon='fish',x=('earring',)),
 'wardens_elder_thessaly':     dict(name='Elder Thessaly',sk='#86aaa2',hs='bald',outfit='robe',coat=TEAL,trim='#1a4a4a',eyes='glow',iris='#7ef0e6',mouth='flat',blush=False,weapon='trident',x=('gills','barnacles','veins')),
 'wardens_crake':              dict(name='Crake',sk='#b07e56',hair='#1a1410',hs='ponytail',hat='bandana',hatc='#2a4a7a',outfit='vest',coat='#6a3a22',shirt='#e4dcc6',iris='#4a3020',mouth='smirk',blush=False,weapon='knife',x=('eyepatch','earring','stubble')),
 # ---- Gilded Charter
 'charter_debt_clerk_abernathy':dict(name='Debt-Clerk Abernathy',sk='#f4caa8',hair='#b8945a',hs='short',outfit='suit',coat=NAVY,shirt='#f2ece0',eyes='wide',iris='#4b6a8a',mouth='flat',weapon='ledger',x=('glasses','sweat')),
 'charter_deckhand_juno':      dict(name='Deckhand Juno',sk='#e4b08a',hair='#e0742e',hs='short',hat='aviator',hatc='#7c4a2c',outfit='jumpsuit',coat='#8a7a3e',trim=CRIM,iris='#3aa05a',mouth='open',weapon='pin',x=('freckles',)),
 'charter_engineer_hadiza':    dict(name='Engineer Hadiza',sk='#6a422a',hair='#1a1410',hs='braid',outfit='apron',coat='#3a4a5a',shirt='#dcd2bc',iris='#3a2418',mouth='smirk',blush=False,weapon='wrench',glove='#5a3a24',x=('brows',)),
 'charter_enforcer_krell':     dict(name='Liquidator Krell',sk='#cf9e7a',hair='#2a1e16',hs='short',outfit='longcoat',coat='#24222a',trim='#8a929a',shirt='#3a3a44',eyes='half',iris='#8a8a92',mouth='flat',blush=False,weapon='pistol',glove='#1a1a20',x=('scar','stubble','furrow')),
 'charter_lady_ottilie_gilt':  dict(name='Lady Ottilie Gilt',sk='#f4caa8',hair='#f0c860',hs='long',outfit='coat',coat='#7a1f34',shirt='#f6eedc',eyes='half',iris='#4a7ab0',mouth='smirk',weapon='parasol',glove='#f2ece0',x=('earring',)),
 # ---- Halcyon
 'halcyon_mr_calloway_vane':   dict(name='Mr. Calloway Vane',sk='#ecc0a0',hair='#1c1c26',hs='short',hat='tophat',hatc=HW,hat2=SKY,outfit='suit',coat=HW,shirt=SKY,pants='#d8dee4',boot='#3a4a5a',iris='#7cc8f4',mouth='smile',weapon='umbrella',glove='#f2f4f6'),
 'halcyon_dr_orsolya_pell':    dict(name='Dr. Orsolya Pell',sk='#dca880',hair='#4a3a3a',hs='bun',hat='circlet',outfit='jumpsuit',coat=HW,trim=SKY,pants='#c8d0d8',boot='#3a4a5a',iris='#4b6a8a',mouth='flat',weapon='flask',glove='#e8eef2',x=('glasses',)),
 'halcyon_agent_seven':        dict(name='Agent Seven',sk='#8a5a3a',hs='bald',outfit='longcoat',coat='#5b6670',trim=SKY,shirt=HW,eyes='half',iris='#9fd8ff',mouth='flat',blush=False,weapon='baton',glove='#2a2e34',x=('respirator','furrow')),
 'halcyon_sister_clear':       dict(name='Sister Clear',sk='#f4dccc',hs='none',hat='veil',hatc=HW,hat2=SKY,outfit='robe',coat=HW,trim=SKY,eyes='glow',iris='#9fe6ff',mouth='smile',weapon='bell',x=('halo',)),
 'halcyon_hollis':             dict(name='Hollis',sk='#b67c52',hair='#5a4a3a',hs='short',hat='cap',hatc='#5a5a4a',hat2='#8a7a6a',outfit='longcoat',coat='#6a5a4a',trim='#8a7a6a',shirt='#c9c0a8',iris='#9fd8ff',mouth='smile',weapon='brolly'),
 # ---- the player's Captain, one per starting faction (added 2026-12-13 for milestone 5 battles; not in the brief's cast, draft)
 'captain_throne':             dict(name='The Captain (Land)',sk='#e8b898',hair='#3a2418',hs='short',hat='tricorn',hatc='#2a1a1d',hat2=GOLD,outfit='longcoat',coat=CRIM,trim=GOLD,shirt=BONE,iris='#5a3a2a',mouth='smirk',weapon='cutlass',glove='#5a3a24',x=('brows',)),
 'captain_wardens':            dict(name='The Captain (Sea)',sk='#cf9e7a',hair='#1e2a30',hs='ponytail',hat='tricorn',hatc='#12292c',hat2='#7ef0e6',outfit='longcoat',coat=TEAL,trim='#c9a24a',shirt='#d9e8e4',iris='#3fd0c4',mouth='smirk',weapon='cutlass',glove='#3a2a1a',x=('brows',)),
 'captain_charter':            dict(name='The Captain (Air)',sk='#efc09a',hair='#6a3a22',hs='short',hat='tricorn',hatc='#172039',hat2=GOLD,outfit='coat',coat=NAVY,trim=GOLD,iris='#3f7fd0',mouth='smirk',weapon='cutlass',glove='#7c4a2c',x=('brows','epaulettes')),
 # ---- enemies
 'enemy_smuggler':             dict(name='Smuggler',sk='#d09a70',hair='#3a2418',hs='short',hat='bandana',hatc='#9a2c34',outfit='vest',coat='#4a4a3a',shirt='#e4dcc6',iris='#3a2418',mouth='sneer',blush=False,weapon='knife',x=('earring','stubble','furrow')),
 'enemy_bellguard':            dict(name='Bellguard',sk='#c48a62',hat='helmet',hatc='#c9a23a',hat2=CRIM,outfit='armor',trim=CRIM,pants='#4a3a3a',boot='#3a2a2a',iris='#3a2a1a',mouth='flat',blush=False,weapon='bell',x=('furrow',),cape='#6a1f24'),
 'enemy_company_enforcer':     dict(name='Charter Liquidator',sk='#dca880',hair='#2a2a30',hs='short',hat='cap',hatc='#24222a',hat2='#8a929a',outfit='longcoat',coat='#24222a',trim='#8a929a',shirt='#3a3a44',eyes='half',iris='#6a6a72',mouth='flat',blush=False,weapon='baton',glove='#1a1a20',x=('furrow',)),
 'boss_patience_brass_steward':dict(name="The Patience's Brass Steward",hat='dive',hatc='#c9902e',hs='none',face=False,outfit='suit',coat='#8a5a26',shirt='#2a4a5a',pants='#5a3a1a',boot='#3a2a1a',glove='#c9902e',weapon='lantern'),
}
