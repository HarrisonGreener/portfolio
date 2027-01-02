/* The hero. A slightly dull website loads and falls over, china letters land on it, and a tower of heavier ones smashes through them.
   Small on purpose: its own little WebGL renderer, letter shapes worked out in advance (words.bin and words.webp),
   and cannon-es for the knocking over. Nothing is drawn while nothing is moving. */
(() => {
  const root = document.documentElement, hero = document.querySelector('.hi'), pin = hero.querySelector('.pin'), dull = document.getElementById('dull'), cv = document.getElementById('tower'), again = document.getElementById('again3d');
  const intro = root.classList.contains('intro');
  const bail = () => { root.classList.remove('intro', 'three', 'fallen', 'wreck'); dull.remove(); cv.remove(); again.remove(); const m = document.getElementById('sound'); if (m) m.remove(); };
  if (!root.classList.contains('three')) { bail(); return; }
  const gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) { bail(); return; }

  try {
  const mood = !/[?&]bright/.test(location.search); if (mood) root.classList.add('mood');   // the moody version: lights down, one spotlight, beams in the haze (add ?bright to the address for the old bright one)
  const tall = matchMedia('(max-width:820px)').matches, WORDS = {"n":38618,"i":107688,"pad":0.42,"words":[{"gap":0.05,"space":{"1":0.26},"halos":null,"L":[[0,258,0.2931,1,0.03811,0.08398,0.23575,0.16115,0],[258,924,0.9607,1.003,0.27208,0.08374,0.23575,0.16115,0],[1182,756,0.8671,1.0091,0.49608,0.08374,0.23575,0.16115,0],[1938,744,0.8066,1,0.70264,0.08398,0.23575,0.16115,0],[2682,906,0.6616,0.994,0.87571,0.08398,0.23575,0.16115,0]]},{"gap":0.05,"space":{},"halos":[[0.00071,0.80769,0.09972,0.06329],[0.10185,0.80769,0.07123,0.06329],[0.1745,0.80769,0.07479,0.06329],[0.25071,0.80769,0.07479,0.06378],[0.32692,0.80769,0.05413,0.06329],[0.38248,0.80769,0.07407,0.06329],[0.45798,0.80769,0.07194,0.06329],[0.53134,0.80769,0.07621,0.06378]],"L":[[3588,720,1.1389,1,0.10577,0.23126,0.17949,0.12269,0],[4308,834,0.5754,1,0.26389,0.23126,0.17949,0.12269,0],[5142,1146,0.6508,1,0.3839,0.23126,0.17949,0.12269,0],[6288,1338,0.6429,1.0079,0.50499,0.23174,0.17949,0.12269,0],[7626,132,0.246,0.996,0.5933,0.23101,0.17949,0.12269,0],[7758,324,0.6389,0.996,0.68127,0.23101,0.17949,0.12269,0],[8082,498,0.5873,0.996,0.79487,0.23101,0.17949,0.12269,0],[8580,1386,0.6706,1.0079,0.90919,0.23174,0.17949,0.12269,0]]},{"gap":0.02,"space":{},"halos":null,"L":[[9966,9528,0.7876,1,0.08939,0.3739,0.21795,0.14898,0],[19494,10092,0.6993,1,0.25356,0.3739,0.21795,0.14898,0],[29586,11304,0.8987,1.0098,0.42771,0.37366,0.21795,0.14898,0],[40890,8976,0.7386,0.9935,0.61111,0.37439,0.21795,0.14898,0],[49866,6900,0.6765,0.9935,0.76887,0.37488,0.21795,0.14898,0],[56766,10164,0.6961,0.9902,0.91845,0.37463,0.21795,0.14898,0]]},{"gap":0.05,"space":{},"halos":[[0.60897,0.80769,0.07692,0.06329],[0.68732,0.80769,0.07051,0.06329],[0.75926,0.80769,0.08476,0.06329],[0.84544,0.80769,0.06909,0.06329],[0.00071,0.87196,0.08405,0.06378],[0.08618,0.87196,0.07479,0.06378],[0.16239,0.87196,0.07051,0.06378],[0.23433,0.87196,0.07621,0.06378]],"L":[[66930,792,0.6894,1,0.06125,0.51144,0.16738,0.11441,0],[67722,624,0.566,1,0.16702,0.51144,0.16738,0.11441,0],[68346,540,0.8426,1,0.29202,0.51144,0.16738,0.11441,0],[68886,462,0.5319,1,0.41845,0.51144,0.16738,0.11441,0],[69348,924,0.8255,1.0043,0.54416,0.5112,0.16738,0.11441,0],[70272,1002,0.6511,1.0043,0.67913,0.5112,0.16738,0.11441,0],[71274,546,0.5574,1.0043,0.78597,0.5112,0.16738,0.11441,0],[71820,792,0.6766,1.0043,0.89494,0.5112,0.16738,0.11441,0]]},{"gap":0.05,"space":{"2":0.3},"halos":null,"sh":[[[73200,180,-0.2143,0.0271,0.3136,0.1126,0.2024,0.0827,1],[73380,96,0.2013,0.2197,0.3759,0.1255,0.1916,0.0241,1],[73476,48,-0.2143,0.263,0.3752,0.1126,0.2002,0.0246,1],[73524,276,0.0584,-0.3582,0.3561,0.1602,0.1374,0.0436,1],[73800,312,0.0649,0.3658,0.3557,0.158,0.1342,0.0438,1],[74112,48,-0.1981,-0.2944,0.3804,0.1288,0.1385,0.0195,1],[74160,180,-0.1515,0.3907,0.3605,0.1753,0.1093,0.0344,1],[74340,240,-0.0606,-0.2348,0.3562,0.197,0.1353,0.0436,1],[74580,168,-0.171,-0.4632,0.3541,0.1558,0.0368,0.0449,1],[74748,24,0.1732,0.0574,0.3895,0.0714,0.0768,0.0104,1],[74772,48,0.211,-0.0487,0.3812,0.1093,0.1006,0.0177,1],[74820,48,0.2143,-0.2154,0.384,0.1082,0.1721,0.0145,1],[74868,120,0.1039,0.2013,-0.3468,0.2229,0.2987,0.0432,0],[74988,240,-0.0022,0,-0.3171,0.3247,0.5,0.0828,0]],[[75984,96,-0.2089,0.3171,0.3866,0.1353,0.1699,0.0132,1],[76080,72,0.2078,-0.3236,0.3867,0.1169,0.1613,0.0129,1],[76152,96,-0.0292,-0.3582,0.3865,0.131,0.1439,0.0114,1],[76248,300,0.0563,0.3853,0.3351,0.1472,0.1169,0.0641,1],[76548,60,-0.2316,0.0812,0.3786,0.119,0.1288,0.0209,1],[76608,132,-0.2543,-0.1136,0.3385,0.0963,0.1634,0.0615,1],[76740,72,-0.1797,-0.382,0.3746,0.1385,0.1201,0.0244,1],[76812,36,0.2511,-0.0942,0.381,0.0996,0.1526,0.0188,1],[76848,60,0.1353,0.3539,0.3887,0.1569,0.0855,0.0112,1],[76908,48,0.1991,0.2413,0.3892,0.1255,0.0898,0.0105,1],[76956,132,-0.1948,-0.1136,0.3412,0.0909,0.1331,0.0588,1],[77088,48,0.2338,0.1764,0.3845,0.1126,0.0725,0.0134,1],[77136,48,0.2359,-0.0184,0.3837,0.1147,0.1504,0.0114,1],[77184,576,0.0758,0.3463,-0.3515,0.2143,0.1558,0.0483,0],[77760,360,-0.0411,-0.2716,-0.3322,0.145,0.2305,0.0678,0],[78120,192,-0.2381,0.0314,-0.3236,0.1126,0.2608,0.0762,0],[78312,96,-0.1797,0.2219,-0.3863,0.132,0.2522,0.0121,0],[78408,228,0.2338,0.1115,-0.3115,0.1169,0.2327,0.0884,0],[78636,48,-0.2403,-0.2565,-0.3782,0.0931,0.1981,0.0212,0],[78684,72,0.184,-0.0855,-0.3809,0.1277,0.2608,0.0191,0],[78756,72,0.2078,-0.2825,-0.3859,0.1385,0.2024,0.0141,0]],[[79542,60,-0.1483,0.1677,0.3869,0.1677,0.2132,0.013,1],[79602,72,-0.1385,-0.0227,0.3731,0.1775,0.1613,0.0268,1],[79674,96,0.1407,0.289,0.3819,0.1407,0.1829,0.0181,1],[79770,84,0.1926,-0.3452,0.3874,0.119,0.1331,0.0126,1],[79854,288,0.1104,0.053,0.3508,0.132,0.1374,0.0491,1],[80142,84,0.1753,-0.1201,0.3847,0.1407,0.1158,0.0149,1],[80226,48,-0.0152,0.3983,0.3844,0.1494,0.1017,0.0123,1],[80274,216,-0.1818,0.3896,0.3722,0.1342,0.1104,0.0272,1],[80490,48,-0.0433,-0.4102,0.3858,0.1558,0.0855,0.0139,1],[80538,108,-0.0043,-0.3258,0.3314,0.0866,0.066,0.0686,1],[80646,60,-0.1255,-0.2219,0.3599,0.0216,0.04,0.0401,1],[80706,36,-0.1439,-0.382,0.3874,0.1093,0.118,0.0122,1],[80742,60,-0.2121,-0.3301,0.3786,0.1039,0.1699,0.0212,1],[80802,156,0.0476,-0.1115,-0.3638,0.2641,0.25,0.0361,0],[80958,144,0.0693,0.2976,-0.3515,0.2121,0.2002,0.0483,0],[81102,60,-0.21,-0.224,-0.3754,0.1061,0.276,0.0245,0],[81162,228,-0.0931,-0.3377,-0.3461,0.1364,0.1602,0.0538,0],[81390,72,0.1234,-0.3626,-0.3863,0.145,0.1288,0.0137,0],[81462,108,-0.0671,0.1916,-0.3839,0.184,0.2024,0.0155,0],[81570,156,-0.197,0.2554,-0.3364,0.119,0.2446,0.0402,0]],[[82464,228,-0.2359,-0.0985,0.3499,0.119,0.1872,0.0488,1],[82692,312,-0.0022,0.3961,0.3682,0.21,0.1061,0.0317,1],[83004,60,0.2348,0.1872,0.383,0.118,0.2045,0.0156,1],[83064,216,-0.1753,-0.3582,0.373,0.145,0.1439,0.027,1],[83280,72,0.2186,-0.1699,0.3786,0.132,0.1461,0.0123,1],[83352,108,0.0022,-0.3539,0.3858,0.1364,0.1483,0.0131,1],[83460,24,0.2381,0.0271,0.3795,0.1169,0.1353,0.0164,1],[83484,60,0.2186,-0.3366,0.3764,0.1147,0.1353,0.0201,1],[83544,48,0.1342,0.3128,0.3847,0.1212,0.1223,0.0141,1],[83592,36,-0.2002,0.3604,0.3866,0.118,0.0747,0.0134,1],[83628,156,-0.1602,0.263,0.36,0.1255,0.0639,0.0399,1],[83784,240,-0.2348,0.1082,0.3568,0.118,0.1818,0.0409,1],[84024,396,-0.184,0.1494,-0.3555,0.171,0.2576,0.0444,0],[84420,156,-0.0801,-0.2868,-0.3712,0.2359,0.2154,0.0287,0],[84576,384,0.2468,-0.2251,-0.3448,0.1082,0.2468,0.055,0],[84960,192,0.2229,0.079,-0.3399,0.1277,0.1613,0.06,0],[85152,228,-0.2338,-0.1677,-0.3437,0.1169,0.1266,0.0505,0],[85380,192,0.2597,0.2911,-0.3538,0.0866,0.1699,0.0462,0],[85572,96,-0.0357,0.3517,-0.3572,0.211,0.1483,0.0423,0]],[[86166,120,0.1374,0.3106,0.3704,0.1548,0.1894,0.0294,1],[86286,84,-0.1277,-0.2695,0.3711,0.1926,0.1916,0.0288,1],[86370,48,0.0541,-0.1071,0.3864,0.158,0.1937,0.0136,1],[86418,288,0.1645,0.0076,0.359,0.1299,0.1699,0.0407,1],[86706,108,-0.1548,-0.0292,0.3464,0.1656,0.0985,0.0534,1],[86814,36,-0.1634,0.4275,0.373,0.1548,0.0725,0.0137,1],[86850,156,0.1169,-0.3561,0.3562,0.1255,0.1439,0.0401,1],[87006,180,0.2229,-0.3647,0.3498,0.0974,0.1353,0.0502,1],[87186,60,-0.21,-0.4102,0.386,0.1104,0.0898,0.0132,1],[87246,60,-0.1613,0.2695,0.3825,0.1591,0.1548,0.0164,1],[87306,36,-0.211,0.1818,0.3777,0.1093,0.1688,0.0222,1],[87342,204,-0.0758,0.0162,-0.3431,0.2446,0.2132,0.0567,0],[87546,108,-0.119,-0.2716,-0.3749,0.2013,0.2284,0.0237,0],[87654,60,-0.1775,0.3139,-0.3721,0.1429,0.1861,0.0275,0],[87714,96,0.1342,-0.2024,-0.3866,0.1212,0.224,0.0134,0],[87810,240,0.1926,-0.3474,-0.3271,0.1277,0.1526,0.0727,0],[88050,48,0.1266,0.0855,-0.3863,0.1158,0.092,0.0115,0],[88098,84,0.184,0.2435,-0.3695,0.1104,0.2197,0.0303,0],[88182,72,-0.0411,0.3669,-0.3772,0.1926,0.1331,0.0228,0]],[[88476,36,0.0087,-0.092,0.379,0.1126,0.1981,0.0205,1],[88512,168,0.0043,0.2446,0.3655,0.1169,0.1407,0.0344,1],[88680,84,0.0011,0.4394,0.3853,0.1201,0.0606,0.0137,1],[88764,108,0.0087,-0.1894,0.3422,0.1126,0.131,0.0559,1],[88872,204,0.0065,-0.4015,0.3317,0.1147,0.1006,0.066,1],[89076,204,0.0065,-0.3258,-0.3186,0.1147,0.1764,0.0717,0],[89280,384,0,0.3593,-0.3671,0.1212,0.1429,0.0329,0],[89664,36,0.0065,0.0758,-0.3724,0.1147,0.1558,0.0266,0],[89700,48,0.0087,-0.0974,-0.3847,0.1126,0.0779,0.0147,0]],[[90306,72,0.1797,-0.1656,0.3352,0.1732,0.1807,0.0646,1],[90378,36,-0.1667,0.1353,0.3747,0.1688,0.2219,0.0126,1],[90414,120,-0.2229,-0.1851,0.3587,0.1126,0.1699,0.041,1],[90534,228,0.0346,0.0985,0.3411,0.1883,0.1591,0.0575,1],[90762,72,0.2554,0.0271,0.3598,0.0974,0.1916,0.0358,1],[90834,288,-0.197,0.4091,0.3649,0.1558,0.0931,0.0328,1],[91122,72,-0.079,-0.0747,0.3886,0.1786,0.1721,0.0109,1],[91194,216,-0.2229,-0.3994,0.3575,0.1126,0.1028,0.0425,1],[91410,48,0.2468,-0.3842,0.3846,0.1061,0.118,0.0129,1],[91458,48,0.0855,-0.3366,0.3817,0.1093,0.1656,0.0139,1],[91506,24,-0.2208,0.2413,0.3864,0.1147,0.0855,0.0135,1],[91530,36,0.1558,0.434,0.3882,0.0628,0.066,0.0116,1],[91566,72,0.263,0.3506,0.3873,0.0877,0.1515,0.0124,1],[91638,108,0.1829,0.3301,0.3872,0.0942,0.118,0.0128,1],[91746,156,0.2197,0.2056,-0.3696,0.131,0.2965,0.0292,0],[91902,60,0.1775,-0.3604,-0.3767,0.1753,0.1418,0.0232,0],[91962,72,-0.2229,-0.3669,-0.3767,0.1126,0.1353,0.0108,0],[92034,108,-0.2229,-0.1374,-0.3614,0.1126,0.0963,0.036,0],[92142,84,0.132,-0.053,-0.3689,0.2208,0.1721,0.0309,0],[92226,132,-0.132,0.1677,-0.3407,0.2208,0.3323,0.0455,0],[92358,24,0.145,0.1439,-0.3907,0.0303,0.0487,0.0092,0]],[[93252,72,0.2208,-0.1775,0.3677,0.1255,0.2294,0.0311,1],[93324,432,0.1926,0.3171,0.3343,0.1494,0.1613,0.0657,1],[93756,384,-0.0065,0.3463,0.3478,0.158,0.1558,0.0522,1],[94140,48,0.1212,-0.0509,0.3809,0.1429,0.1006,0.0191,1],[94188,60,-0.1299,-0.3972,0.3834,0.1732,0.105,0.0164,1],[94248,276,-0.1374,-0.1764,0.3523,0.1699,0.1699,0.0477,1],[94524,108,-0.2121,0.3106,0.385,0.1082,0.1634,0.015,1],[94632,60,0.1494,-0.3734,0.3834,0.1147,0.1288,0.0166,1],[94692,48,-0.2262,0.1548,0.3832,0.118,0.1201,0.0118,1],[94740,300,-0.2294,-0.0768,0.3158,0.1169,0.2045,0.0836,1],[95040,60,-0.2197,-0.0227,-0.3785,0.1266,0.2067,0.0188,0],[95100,144,-0.0379,0.3247,-0.3791,0.1959,0.1753,0.0208,0],[95244,120,0.1277,-0.3874,-0.3797,0.1883,0.1147,0.0202,0],[95364,348,0.1926,0.329,-0.3313,0.1494,0.171,0.0687,0],[95712,72,-0.1937,-0.3323,-0.3833,0.1353,0.1613,0.0163,0],[95784,96,-0.2251,0.2652,-0.3832,0.1126,0.1742,0.0167,0],[95880,72,0.1861,-0.1515,-0.3813,0.1602,0.1797,0.0186,0],[95952,60,0.1623,-0.0498,-0.3735,0.184,0.1017,0.0207,0]]],"L":[[72612,588,0.6537,1,0.05734,0.63023,0.16453,0.11246,0],[75228,756,0.7013,1.0043,0.18091,0.62999,0.16453,0.11246,0],[78828,714,0.632,1,0.34402,0.63023,0.16453,0.11246,0],[81726,738,0.71,1.0043,0.46439,0.62999,0.16453,0.11246,0],[85668,498,0.6407,1,0.58761,0.63023,0.16453,0.11246,0],[88254,222,0.2424,1.0043,0.67023,0.62999,0.16453,0.11246,0],[89748,558,0.7056,1.0043,0.76104,0.62999,0.16453,0.11246,0],[92382,870,0.6926,1.0043,0.88818,0.62999,0.16453,0.11246,0]]},{"gap":0.05,"space":{"1":0.3},"halos":null,"sh":[[[96162,228,0,0.3772,0.3388,0.1142,0.1228,0.0588,1],[96390,84,-0.0194,-0.1153,0.3501,0.0948,0.1735,0.0499,1],[96474,156,0,0.1466,0.3448,0.1142,0.1078,0.0549,1],[96630,48,0.0216,-0.0313,0.3778,0.0884,0.1713,0.0201,1],[96678,144,0,-0.2899,0.3284,0.1142,0.0981,0.0716,1],[96822,192,0,-0.4213,0.364,0.1142,0.0787,0.0355,1],[97014,192,0,0.0657,-0.3604,0.1142,0.2338,0.035,0],[97206,60,0,0.3664,-0.3789,0.1142,0.1336,0.0211,0],[97266,36,-0.0022,-0.4203,-0.3867,0.1099,0.0733,0.0093,0],[97302,168,0,-0.2144,-0.3371,0.1142,0.1735,0.0603,0]],[[97962,36,-0.2188,-0.0388,0.3805,0.1088,0.1853,0.0113,1],[97998,132,-0.1832,-0.3588,0.3349,0.1444,0.1347,0.0629,1],[98130,48,0.2177,0.0862,0.3768,0.1099,0.1767,0.0222,1],[98178,60,0.0323,0.4009,0.3843,0.222,0.097,0.0154,1],[98238,132,-0.2177,0.0938,0.3466,0.1099,0.1821,0.0499,1],[98370,84,0.1293,0.195,0.3848,0.1724,0.167,0.015,1],[98454,240,0.0862,-0.3631,0.3466,0.1466,0.1304,0.0518,1],[98694,180,0.194,-0.2834,0.361,0.1207,0.0938,0.0389,1],[98874,72,-0.1099,-0.3265,0.3796,0.1487,0.111,0.0203,1],[98946,36,0.2091,-0.1455,0.3883,0.1164,0.055,0.0117,1],[98982,120,-0.0797,0.3653,0.3577,0.0797,0.0959,0.0391,1],[99102,48,-0.2403,0.3631,0.3851,0.0873,0.1347,0.0137,1],[99150,324,0.2004,-0.0916,-0.3455,0.1272,0.2468,0.0522,0],[99474,60,-0.2414,0.2306,-0.3645,0.0862,0.2672,0.0299,0],[99534,84,0.0517,0.3276,-0.3716,0.2672,0.1703,0.0284,0],[99618,288,0.0625,0.2338,-0.3379,0.2349,0.2317,0.0604,0],[99906,240,0.1379,-0.3567,-0.3425,0.1207,0.1196,0.0567,0],[100146,24,-0.1918,-0.055,-0.3898,0.0797,0.0722,0.0098,0],[100170,60,-0.1315,-0.4084,-0.3831,0.1961,0.0894,0.0169,0],[100230,204,-0.1325,-0.2381,-0.3572,0.195,0.2295,0.0418,0]],[[101172,72,-0.2155,0.1778,0.3861,0.1272,0.2252,0.0137,1],[101244,84,0.0754,-0.3955,0.38,0.1767,0.1045,0.02,1],[101328,60,-0.0453,0.3825,0.3852,0.1983,0.1153,0.0143,1],[101388,48,-0.2188,-0.1713,0.3802,0.1239,0.1692,0.0197,1],[101436,48,0.2155,0.1907,0.3868,0.1142,0.1778,0.0131,1],[101484,276,0.0862,0.3438,0.3419,0.1832,0.1196,0.055,1],[101760,96,0.0668,-0.1713,0.3745,0.1746,0.1864,0.0255,1],[101856,60,-0.1983,-0.3728,0.3881,0.1272,0.1164,0.0118,1],[101916,108,-0.278,-0.0054,0.375,0.0733,0.167,0.0243,1],[102024,72,0.2414,-0.0162,0.3871,0.1099,0.2338,0.0119,1],[102096,36,0.2435,-0.2468,0.388,0.0776,0.1412,0.0109,1],[102132,120,0.1433,-0.3373,-0.3845,0.1886,0.1627,0.0155,0],[102252,120,-0.0334,0.2834,-0.3727,0.236,0.2144,0.0273,0],[102372,264,0.2047,0.2338,-0.342,0.1466,0.2597,0.058,0],[102636,48,0.2306,-0.0377,-0.3759,0.1164,0.1563,0.0214,0],[102684,252,-0.2047,-0.3114,-0.3575,0.1422,0.1843,0.0424,0],[102936,60,-0.1196,-0.32,-0.3744,0.1024,0.18,0.0253,0],[102996,156,-0.236,0.2252,-0.3249,0.1131,0.1519,0.0751,0],[103152,60,-0.2198,0.0668,-0.3745,0.1315,0.2112,0.0253,0]],[[103536,60,0.2231,0.3653,0.3771,0.1175,0.1304,0.0229,1],[103596,192,0.1897,-0.042,0.3457,0.153,0.1756,0.0541,1],[103788,48,0.2349,-0.3524,0.384,0.1078,0.1455,0.0159,1],[103836,36,-0.2263,-0.1789,0.3826,0.1078,0.1358,0.0174,1],[103872,36,0.2241,0.1433,0.3856,0.1185,0.1498,0.0142,1],[103908,120,-0.0808,0.3103,0.3616,0.1325,0.1832,0.0377,1],[104028,132,0.0593,-0.2834,0.3427,0.139,0.2144,0.0516,1],[104160,48,-0.2295,-0.3998,0.3868,0.1088,0.0981,0.0121,1],[104208,48,0.0054,-0.0356,0.3825,0.1196,0.1778,0.0175,1],[104256,72,-0.2532,0.3642,0.3853,0.0894,0.1336,0.0136,1],[104328,84,-0.2284,-0.0065,0.3601,0.1099,0.1207,0.0378,1],[104412,60,0.2748,-0.1261,0.3529,0.0679,0.1088,0.0462,1],[104472,36,-0.1293,0.0636,0.3856,0.1444,0.083,0.0138,1],[104508,36,-0.1681,0.1907,0.3723,0.1703,0.1153,0.014,1],[104544,72,-0.0851,-0.0409,-0.3788,0.2489,0.1659,0.0211,0],[104616,60,-0.1703,0.3287,-0.3686,0.1724,0.167,0.0312,0],[104676,108,-0.0744,0.0894,-0.3524,0.264,0.1821,0.0361,0],[104784,156,0.2241,-0.292,-0.3599,0.1185,0.2058,0.04,0],[104940,48,-0.2284,-0.3416,-0.3853,0.1099,0.1563,0.0137,0],[104988,24,0.0647,-0.3373,-0.386,0.0841,0.1347,0.013,0],[105012,72,0.1379,0.3804,-0.3898,0.0323,0.1153,0.0102,0],[105084,36,0.2543,0.0744,-0.3656,0.0884,0.2317,0.0206,0],[105120,120,0.2468,0.3556,-0.3425,0.0938,0.1422,0.0552,0]],[[105480,24,0.0409,0.0873,0.3864,0.0733,0.1002,0.011,1],[105504,144,-0.0022,0,0.3867,0.1164,0.1897,0.0133,1],[105648,264,0,0.1121,-0.3379,0.1185,0.0776,0.0602,0],[105912,108,0.0065,-0.042,-0.3871,0.1121,0.1476,0.0121,0]],[[106392,72,-0.0043,0.2705,0.3698,0.1616,0.2274,0.0299,1],[106464,96,-0.0022,-0.1088,0.3789,0.125,0.1627,0.0206,1],[106560,108,-0.1315,0.3912,0.3644,0.194,0.1067,0.0336,1],[106668,180,-0.0032,-0.4009,0.3447,0.1261,0.097,0.0543,1],[106848,36,-0.0032,-0.2101,0.3765,0.1261,0.1175,0.0235,1],[106884,48,0.2403,0.3933,0.3842,0.083,0.1045,0.0134,1],[106932,48,0.0894,0.2597,0.3726,0.1455,0.2123,0.0273,1],[106980,348,0,0.3912,-0.2954,0.3254,0.1067,0.0933,0],[107328,108,-0.083,0.1843,-0.3827,0.2209,0.1972,0.0172,0],[107436,72,-0.0032,-0.1843,-0.3796,0.1261,0.208,0.0146,0],[107508,180,-0.0043,-0.3901,-0.3338,0.1272,0.1078,0.0662,0]]],"L":[[96012,150,0.2284,1,0.02244,0.7483,0.16524,0.11295,0],[97470,492,0.6552,0.9957,0.15313,0.74854,0.16524,0.11295,0],[100434,738,0.7026,1,0.27742,0.74781,0.16524,0.11295,0],[103212,324,0.6853,0.9957,0.40349,0.74805,0.16524,0.11295,0],[105240,240,0.2371,0.3793,0.48896,0.71324,0.16524,0.11295,0.6207],[106020,372,0.6509,1,0.56873,0.7483,0.16524,0.11295,0]]}]};
  const get = (f) => fetch('/new-hero/home/' + f).then((r) => { if (!r.ok) throw 0; return r; }), file = Promise.all([get('words.bin').then((r) => r.arrayBuffer()), get('words.webp').then((r) => r.blob()).then((b) => createImageBitmap(b))]);
  const physics = import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/+esm').catch(() => null);

  /* ---- where every letter lives ---- */
  const W = 10, DEEP = tall ? 1.9 : 1.6;
  /* the headline's letters are cut out of four pictures (words/tool.html): planks, towers, skin and brick */
  const word = (k, from = 0, to = 99) => {
    const o = WORDS.words[k], L = o.L.slice(from, to), sp = (i) => i ? o.gap + (o.space[i + from] || 0) : 0; let w = 0, x = -W / 2; L.forEach((g, i) => { w += g[2] + sp(i); });
    const h = W / w, v = h * (tall ? 1 : 0.8), size = [h, v, DEEP / 0.8];   // a touch wider on big screens, so the tower fills them
    return { h: v, letters: L.map((g, i) => {
      x += sp(i) * h; const pic = g.slice(4, 8), l = { s: g, kind: Math.min(k, 4), pic, halo: o.halos ? o.halos[i + from] : null, lit: k === 3 ? 0 : 1, zap: 0, x: x + g[2] * h / 2, h, base: g[8] * v, size, half: [g[2] * h / 2, g[3] * v / 2, DEEP / 2], dy: 0, jelly: k === 2 ? { q: 0, v: 0, s: 0, u: 0 } : null }; x += g[2] * h;
      // the pieces it breaks into: patterned plates off the front, plain ones off the back
      if (o.sh) l.bits = o.sh[i + from].map((b) => ({ s: b, kind: b[8] ? 5 : 6, pic: [pic[0] + b[2] * pic[2], pic[1] - b[3] * pic[3], pic[2], pic[3]], at: [b[2] * size[0], b[3] * size[1], b[4] * size[2]], half: [b[5] * size[0], b[6] * size[1], b[7] * size[2]], size, h, dy: 0, sc: 1, p: [0, 0, 0], q: [0, 0, 0, 1], show: false }));
      return l; }) };
  };
  const stack = (rows) => { let y = 0; const out = []; for (const r of rows) { r.letters.forEach((l, i) => out.push({ ...l, row: rows.indexOf(r), i, home: [l.x, y + l.base + l.half[1], 0], p: [l.x, y + l.base + l.half[1], 0], q: [0, 0, 0, 1], sc: 1 })); y += r.h; } out.height = y; return out; };
  const tower = stack([word(3), word(2), ...(tall ? [word(1, 3), word(1, 0, 3)] : [word(1)]), word(0)]), ROWS = tall ? 5 : 4;
  const slab = stack([word(4), word(5)]), bits = slab.flatMap((l) => l.bits);
  tower.forEach((l) => { l.show = false; }); slab.forEach((l) => { l.show = false; });

  /* ---- drawing ---- */
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n' + src); gl.compileShader(s); return s; };
  const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.bindAttribLocation(p, 0, 'P'); gl.bindAttribLocation(p, 1, 'N'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const TURN = 'vec3 tn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}';
  const PCF = 'uniform sampler2DShadow M;float lit(vec4 s){vec3 c=s.xyz*.5+.5;if(c.x<0.||c.y<0.||c.x>1.||c.y>1.)return 1.;float r=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)r+=texture(M,c+vec3(vec2(x,y)*.0011,-.0022));return r/9.;}';
  let flat, dark, floorVao, map, fbo, soft, glow, vao, skinTex, haze, veil, mist, mistAt = [0, 0], night = 0, spot = 0, small = 0, aim = [0, 0], aimTo = [0, 0];
  const LIGHT = norm(mood ? [-0.34, 0.52, 1] : [-0.62, 1, 0.78]);
  // the moody version's spotlight stands behind whoever is looking, like a lamp in front of a film set. Y: how dark it is, how wide the spotlight is, and where it points. B: how far on it is
  const CONE = 'uniform float B;uniform vec4 Y;float cone(vec3 g,vec3 D){vec3 q=g-vec3(Y.zw,0.);float t=dot(q,D),c=length(q-D*t),r=Y.y*max(.25,1.-t/30.);return B*(1.-smoothstep(r*.4,r*1.08,c));}';
  function norm(a) { const l = Math.hypot(...a); return a.map((v) => v / l); }
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const look = (e, t) => { const z = norm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]), x, y, z }; };
  function setup([sb, pic]) {
    // J: how squashed and how sheared a jelly letter is, and half its height
    const JIG = 'uniform vec4 J;vec3 jig(vec3 r){float t=clamp((r.y+J.z)/(2.*J.z),0.,1.);r.y=(r.y+J.z)*(1.+J.x)-J.z;r.xz*=1.-J.x*(.35+2.2*t*(1.-t));r.x+=J.y*t*t*J.z;return r;}';
    dark = prog(TURN + JIG + 'layout(location=0)in vec3 P;uniform mat4 L;uniform vec3 T,S;uniform vec4 Q;void main(){gl_Position=L*vec4(jig(tn(Q,P*S))+T,1.);}', 'void main(){}');
    soft = prog(TURN + JIG + 'layout(location=0)in vec3 P;layout(location=1)in vec3 N;uniform mat4 V,L;uniform vec3 T,S;uniform vec4 Q;out vec3 n,g,p,f;out vec4 s;void main(){p=P;f=N;g=jig(tn(Q,P*S))+T;n=tn(Q,normalize(N/S));s=L*vec4(g+n*.03,1.);gl_Position=V*vec4(g,1.);}',
      // the picture is on the front; the sides are drawn here, each in its own material: sawn grain, rows of windows, painted metal, white glaze. Then each material takes the light its own way: 0 wood, 1 glass and steel, 2 skin, 3 brick
      'in vec3 n,g,p,f;in vec4 s;uniform vec3 D,E,S;uniform vec4 C;uniform int I;uniform float O;uniform sampler2D K;uniform vec4 U;out vec4 o;' + PCF + CONE + `float ha(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+1.),f.x),f.y);}
void main(){float w2=I==0?.1:I==1?.12:I==3?.022:I==2?.2:.03,z=mod((.4-p.z)*S.z/S.y,2.*w2);z=min(z,2.*w2-z);if(p.z>.4)z=0.;vec2 i=p.xy-f.xy*z;vec3 a=texture(K,C.xy+vec2(i.x,-i.y)*C.zw).rgb,m=normalize(n),v=normalize(E-g),h=normalize(v+D),k;float l=lit(s),d=dot(m,D),e=max(d,0.)*l,sp=max(dot(h,m),0.),em=0.;
float sd=I==2||I>4?0.:1.-smoothstep(.6,.9,abs(f.z)),pane=0.;
if(sd>0.){float dz=S.z/S.y,q=(.4-p.z)*dz,q2=.8*dz-q,u=dot(p.xy,normalize(vec2(-f.y,f.x)+1e-5)),far=fwidth(q);vec3 b=a;
if(I==0){vec3 c=textureLod(K,C.xy+vec2(p.x-f.x*.05,-(p.y-f.y*.05))*C.zw,4.).rgb;vec2 w=vec2(q*17.+vn(vec2(u*3.,C.x*90.))*1.6,u*2.2+C.x*60.);float g=vn(w),t=mix(.5,vn(w*vec2(4.3,2.1)),smoothstep(.02,.004,far)),cr=smoothstep(.07,.0,abs(vn(w*vec2(.9,.7)+7.)-.5))*smoothstep(.45,.8,g);b=c*(.62+.42*g+.26*t)*(1.-.5*cr);}
else if(I==1){vec2 c=vec2((q-.05)/.088,u/.072),fc=fract(c),aa=fwidth(c)*.8;float in1=smoothstep(.10,.10+aa.x,fc.x)*smoothstep(.90,.90-aa.x,fc.x)*smoothstep(.16,.16+aa.y,fc.y)*smoothstep(.84,.84-aa.y,fc.y),wall=(1.-smoothstep(.45,.6,abs(f.y)))*step(.05,q)*step(.03,q2)*step(p.y,.5),r=ha(floor(c)+floor(C.xy*400.));vec3 metal=vec3(.40,.41,.42)*(.92+.16*vn(vec2(q*60.,u*4.)));pane=in1*wall*step(.60,r);b=mix(metal,mix(vec3(.13,.15,.17)*(.8+.5*r),vec3(1.,.74,.40)*(.55+.6*ha(floor(c)+3.)),step(.60,r)),in1*wall);}
else if(I==3){float lip=smoothstep(.055,.05,q)+smoothstep(.04,.035,q2),seam=smoothstep(.012,.0,abs(q-.055))+smoothstep(.010,.0,abs(q2-.04));b=vec3(.15,.165,.155)*(.86+.28*vn(vec2(q*7.,u*2.)))*(1.+.7*lip)*(1.-.55*seam);}
else{float e1=min(q,q2),t=max(far,.002),bl=smoothstep(.040-t,.040,e1)*smoothstep(.066+t,.066,e1)+smoothstep(.082-t,.082,e1)*smoothstep(.090+t,.090,e1);b=mix(vec3(.91,.92,.94),vec3(.13,.24,.55),clamp(bl,0.,1.)*.9);}
a=mix(a,b,sd);}
// skin round the sides: plain, with one sewn seam, never a mirror of the front (that gave the P four ears)
if(I==2){float dz=S.z/S.y,q=(.4-p.z)*dz,u=dot(p.xy,normalize(vec2(-f.y,f.x)+1e-5)),on=smoothstep(.0,.07,q)*(1.-smoothstep(.75,.97,abs(f.z)));vec2 c=p.xy-f.xy*.13;vec3 b=textureLod(K,C.xy+vec2(c.x,-c.y)*C.zw,5.).rgb*(.93+.14*vn(vec2(q*9.,u*7.)+C.x*50.));float x=q-.42*dz-.012*sin(u*9.),w=abs(x),t=abs(fract(u*9.)-.5)/9.;b=mix(b,b*vec3(.80,.55,.50),smoothstep(.05,.0,w)*.6);b=mix(b,vec3(.24,.10,.08),max(smoothstep(.008,.004,w),smoothstep(.007,.003,t)*smoothstep(.045,.038,w))*.85);a=mix(a,b,on);}
if(I==0)k=a*(.6+.12*m.y+.66*e);
else if(I==1){vec3 r=reflect(-v,m);float on=smoothstep(.1,.28,a.r-a.b)*smoothstep(.4,.65,a.r),b=r.x*.8+r.y;k=a*(.6+.12*m.y+.55*e)+(pow(sp,50.)*.5+smoothstep(.0,.05,b)*smoothstep(.3,.2,b)*.07)*mix(.3,1.,l);on=mix(on,pane,sd);k=mix(k,a*1.35+vec3(.10,.06,.0),on);em=on;}
else if(I==2){float w=max((d+.35)/1.35,0.)*mix(.25,1.,l),t=smoothstep(0.,.35,w)*smoothstep(.75,.3,w),rim=pow(1.-max(dot(m,v),0.),3.);k=a*(vec3(.50,.50,.52)+.1*m.y+w*vec3(.60,.62,.64))+a*vec3(.10,.01,.0)*t+pow(sp,26.)*l*.11+rim*vec3(.16,.09,.07)*(.5+.5*m.y);}
else if(I==3){float on=smoothstep(.10,.30,a.g-a.b)*(1.-sd);vec3 off=vec3(dot(a,vec3(.34,.33,.33)))*.55;k=mix(a,off,on*(1.-O));k=k*(.55+.12*m.y+.5*e)+pow(sp,40.)*.25*l;k=mix(k,a*1.3+vec3(.06,.10,.05),on*O);float sg=sd*O*exp(-(.4-p.z)*S.z/S.y*7.);k+=sg*vec3(.05,.30,.04);em=clamp(on*O+sg,0.,1.);}
else{if(I>4){float o=I==5?f.z:-f.z;if(o<.5)a=o<-.5?vec3(.90,.91,.92):vec3(.84,.82,.77);}vec3 r=reflect(-v,m);float b=r.x*.8+r.y;k=a*(vec3(.62,.63,.65)+.1*m.y+.46*e)+(pow(sp,90.)*.8+smoothstep(.1,.13,b)*smoothstep(.34,.31,b)*smoothstep(.2,.5,r.z)*.10)*mix(.25,1.,l)+.10*pow(1.-max(dot(m,v),0.),3.);}
// lights down: what the spotlight reaches, plus green from the neon below and amber from the windows
if(Y.x>0.){float c=cone(g,D)*l*(I==1?.45:I==2?.72:1.);vec3 dk=k*(vec3(.40,.44,.48)+.08*m.y+vec3(.88,.78,.62)*c*(.3+.7*max(d,0.))+(I==2?.4:1.)*(vec3(.08,.85,.14)*U.w*exp(-max(g.y-U.x,0.)*1.1)*(.55-.45*m.y)+vec3(.9,.52,.2)*.4*exp(-max(max(U.y-g.y,g.y-U.z),0.)*1.6)));k=mix(k,mix(dk,k*1.12,em),Y.x);}o=vec4(k,1.);}`);
    if (mood) {
      const FULL = 'out vec2 c;void main(){c=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(c,0.,1.);}';
      // the wall behind the set, with the letters' soft shadows on it, and the beams: walk along each line of sight and add up how much lit air it passes through. The letters' own shadow map says where the light is blocked
      haze = prog(FULL, 'in vec2 c;uniform vec3 D,E;uniform vec4 X;uniform vec2 Z;uniform mat4 L;uniform sampler2DShadow M;out vec4 o;' + CONE + 'const float n=' + (tall ? '16.' : '24.') + ';void main(){vec3 d=vec3(c.x*X.x,(c.y-X.z)*X.y,-1.),a=normalize(cross(D,vec3(0.,0.,1.)));float j=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))),v=0.;for(float i=0.;i<n;i++){vec3 g=E+d*(E.z-mix(Z.x,Z.y,(i+j)/n));if(g.y<0.)continue;vec3 s=(L*vec4(g,1.)).xyz*.5+.5;float l=s.x<0.||s.y<0.||s.x>1.||s.y>1.?1.:texture(M,s-vec3(0.,0.,.002)),u=dot(g,a);v+=l*cone(g,D)*(.5+.5*sin(u*2.1+1.6*sin(u*.9)));}v=v/n*abs(Z.y-Z.x)*X.w*Y.x;vec3 k=vec3(1.,.9,.7)*v;if(Z.y<0.){vec3 g=E+d*(E.z+5.);if(g.y>0.){vec3 s=(L*vec4(g,1.)).xyz*.5+.5;float l=0.;for(float i=0.;i<8.;i++){float q=(i+j)*2.4;l+=texture(M,s+vec3(vec2(cos(q),sin(q))*.014*sqrt((i+.5)/8.),-.002));}k+=vec3(.27,.33,.25)*Y.x*cone(g,D)*l/8.;}}o=vec4(k,0.);}');
      veil = prog(FULL, 'in vec2 c;uniform sampler2D H;uniform vec2 W;out vec4 o;void main(){vec2 t=c*.5+.5;o=vec4((texture(H,t+W*vec2(-1.,-1.)).rgb+texture(H,t+W*vec2(1.,-1.)).rgb+texture(H,t+W*vec2(-1.,1.)).rgb+texture(H,t+W).rgb)*.25,0.);}');
      mist = [0, 1].map(() => ({ t: gl.createTexture(), f: gl.createFramebuffer() }));
    }
    // light from the windows, spilling out over whatever is next to them
    glow = prog(TURN + 'uniform mat4 V;uniform vec3 T,S;uniform vec4 Q,H;uniform vec2 B;out vec2 t;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);t=H.xy+vec2(c.x,1.-c.y)*H.zw;gl_Position=V*vec4(tn(Q,vec3((c*2.-1.)*B,.415)*S)+T,1.);}', 'in vec2 t;uniform sampler2D K;uniform float O;out vec4 o;void main(){vec3 c=max(texture(K,t).rgb-.012,0.);o=vec4(c*(c.g>c.r?.85:1.25)*O,0.);}');
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); const sn = WORDS.n, si = WORDS.i;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Int16Array(sb, 0, sn * 3), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Int8Array(sb, sn * 6 + si * 2, sn * 3), gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(sb, sn * 6, si), gl.STATIC_DRAW);
    skinTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, skinTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, pic); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.activeTexture(gl.TEXTURE0);
    flat = prog('layout(location=0)in vec3 P;uniform mat4 V,L;out vec4 s;out vec2 g;void main(){g=P.xz;s=L*vec4(P,1.);gl_Position=V*vec4(P,1.);}', 'in vec4 s;in vec2 g;uniform vec3 G,D;out vec4 o;' + PCF + CONE + 'void main(){vec2 d=vec2(max(abs(g.x)-G.y,0.),max(abs(g.y)-G.z,0.));float t=G.x*.42*exp(-dot(d,d)*.16-length(d)*.35),k=.34*(1.-lit(s))*(1.-t)*(Y.x>0.?smoothstep(-5.2,-4.8,g.y):1.);o=vec4(vec3(.22,.85,.18)*t*(1.+Y.x),min(1.,k+t*(1.-Y.x)));if(Y.x>0.)o.rgb+=Y.x*vec3(.50,.42,.30)*cone(vec3(g.x,0.,g.y),D)*lit(s)*smoothstep(-5.2,-4.8,g.y);}');   // shadows, and the neon's light on the floor
    floorVao = gl.createVertexArray(); gl.bindVertexArray(floorVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-60, 0, -60, -60, 0, 60, 60, 0, -60, 60, 0, 60]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    map = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, map); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1024, 1024);
    for (const [a, b] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0); gl.drawBuffers([gl.NONE]); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0);
  }
  const R = Math.max(9, tower.height * 0.78), MID = tower.height / 2, lightView = look([LIGHT[0] * 24, LIGHT[1] * 24 + MID, LIGHT[2] * 24], [0, MID, 0]).m, lightM = mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 24, 0, 0, 0, -1, 1]), lightView);
  let cw = 0, ch = 0, dpr = 1, cap = 2, cam, tx = 1, ty = 1, dist = 20, eye = 3, shift = 0, shake = 0;
  function fit() {
    const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; cw = w; ch = h; dpr = Math.min(cap, devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ty = tall ? 0.42 : 0.34; tx = ty * w / h;
    const low = -1 + 2 * (tall ? 0.12 : 0.125), high = 1 - 2 * (w > 820 ? 84 : 78) / h;   // from just above the strip to just under the logo
    dist = Math.max(tower.height / (high - low) / ty, (W + 0.2) / (w > 820 ? 1.84 : 1.9) / tx);
    const half = dist * ty, spare = (high - low) - tower.height / half; eye = tower.height * 0.6; shift = low + spare * 0.45 + eye / half;
    if (mist) { mistAt = [Math.max(1, Math.round(cv.width / dpr / 3)), Math.max(1, Math.round(cv.height / dpr / 3))]; gl.activeTexture(gl.TEXTURE2); for (const m of mist) { gl.bindTexture(gl.TEXTURE_2D, m.t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ...mistAt, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m.t, 0); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); }
    pin.style.perspective = ch / 2 / ty + 'px'; pin.style.perspectiveOrigin = '50% ' + ch / 2 * (1 - shift) + 'px';   // the fallen page lies on the same floor as the letters
  }
  function draw() {
    const k = shake * (Math.random() - 0.5), j = shake * (Math.random() - 0.5), e = [0.2 + k, eye + j, dist + DEEP / 2], t = [e[0], e[1], 0];
    const v = look(e, t), a = 1, b = 90; cam = { e, ...v };
    const V = mul(new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, -shift, -(b + a) / (b - a), -1, 0, 0, -2 * a * b / (b - a), 0]), v.m);
    const on = [...slab, ...tower, ...bits].filter((l) => l.show), each = (u, full) => { gl.bindVertexArray(vao); for (const l of on) {
      const j = l.jelly; gl.uniform3f(u.T, l.p[0], l.p[1] + (l.ride || 0), l.p[2]); gl.uniform3fv(u.S, l.size); gl.uniform4fv(u.Q, l.q); gl.uniform4f(u.J, j ? j.q : 0, j ? j.s : 0, j ? reach(l.q, l.half)[1] : 1, 0);
      if (full) { gl.uniform4fv(u.C, l.pic); gl.uniform1i(u.I, l.kind); gl.uniform1f(u.O, l.lit); } gl.drawElements(gl.TRIANGLES, l.s[1], gl.UNSIGNED_SHORT, l.s[0] * 2); } };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(dark.p); gl.uniformMatrix4fv(dark.u.L, false, lightM); each(dark.u);
    const Y = spot ? [night, tower.height * (tall ? 0.72 : 0.95), aim[0], MID + aim[1]] : [night, 6.6, 0, slab.height * 0.5], misty = mist && night > 0;
    if (misty) { gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(floorVao); gl.useProgram(haze.p); gl.viewport(0, 0, ...mistAt); gl.uniformMatrix4fv(haze.u.L, false, lightM); gl.uniform3fv(haze.u.D, LIGHT); gl.uniform3fv(haze.u.E, e); gl.uniform4fv(haze.u.Y, Y); gl.uniform1f(haze.u.B, lamp());
      for (const [i, z0, z1, k] of [[0, DEEP / 2, -5, 0.022], [1, 6, DEEP / 2, 0.012]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, mist[i].f); gl.uniform2f(haze.u.Z, z0, z1); gl.uniform4f(haze.u.X, tx, ty, shift, k); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
    const lay = (i) => { if (!misty) return; gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(floorVao); gl.useProgram(veil.p); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, mist[i].t); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(veil.u.H, 2); gl.uniform2f(veil.u.W, 1 / mistAt[0], 1 / mistAt[1]); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); lay(0);
    const neon = tower.filter((l) => l.halo && l.kind === 3), bright = neon.every((l) => l.down) ? neon.reduce((a, l) => a + l.lit, 0) / neon.length : 0, panes = tower.filter((l) => l.kind === 1), lights = panes.every((l) => l.down);
    gl.useProgram(soft.p); gl.uniformMatrix4fv(soft.u.V, false, V); gl.uniformMatrix4fv(soft.u.L, false, lightM); gl.uniform3fv(soft.u.D, LIGHT); gl.uniform3fv(soft.u.E, e); gl.uniform1i(soft.u.K, 1); gl.uniform4fv(soft.u.Y, Y); gl.uniform1f(soft.u.B, lamp()); gl.uniform4f(soft.u.U, Math.max(...neon.map((l) => l.home[1] + l.half[1])), lights ? Math.min(...panes.map((l) => l.home[1] - l.half[1])) : 99, lights ? Math.max(...panes.map((l) => l.home[1] + l.half[1])) : 99, bright); each(soft.u, true);
    gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.u.V, false, V); gl.uniformMatrix4fv(flat.u.L, false, lightM); gl.uniform4fv(flat.u.Y, Y); gl.uniform1f(flat.u.B, lamp()); gl.uniform3fv(flat.u.D, LIGHT); gl.uniform3f(flat.u.G, bright, W / 2, DEEP / 2); gl.bindVertexArray(floorVao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (!mood || night > 0) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);   // no shadows on the boring site while it is still standing
    gl.useProgram(glow.p); gl.uniformMatrix4fv(glow.u.V, false, V); gl.uniform1i(glow.u.K, 1); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); for (const l of on) if (l.halo) { gl.uniform3f(glow.u.T, l.p[0], l.p[1] + (l.ride || 0), l.p[2]); gl.uniform3fv(glow.u.S, l.size); gl.uniform4fv(glow.u.Q, l.q); gl.uniform4fv(glow.u.H, l.halo); gl.uniform1f(glow.u.O, l.lit * (1 + (l.kind === 3 ? 0.35 : -0.25) * night)); gl.uniform2f(glow.u.B, l.s[2] / 2 + WORDS.pad, l.s[3] / 2 + WORDS.pad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.depthMask(true); gl.disable(gl.BLEND); lay(1);
  }
  // once every word has landed the lamp catches twice, then comes up
  const lamp = () => !spot ? small : spot < 0.16 ? spot * 3 : spot < 0.3 ? 0.06 : spot < 0.4 ? 0.7 : spot < 0.5 ? 0.2 : Math.min(1, 0.2 + (spot - 0.5) * 1.3);
  // the lights go down as the boring website falls; after that the spotlight leans towards the mouse
  function dusk(dt) {
    if (!mood) return false; const on = !root.classList.contains('intro') || root.classList.contains('fallen'); root.classList.toggle('night', on); night = on ? Math.min(1, night + dt / 1.1) : 0;
    if (!on || tower.some((l) => !l.show)) spot = 0; else if (spot > 0 || done || tower.every((l) => l.down)) spot = Math.min(1.2, spot + dt);
    for (const i of [0, 1]) aim[i] += (aimTo[i] - aim[i]) * Math.min(1, dt * 5); 
    // before that, a small one of its own for the china words: on as the old site falls, out once they are smashed
    const was = small; small = on && !spot && slab.some((l) => l.show) ? Math.min(1, small + dt / 0.35) : on ? Math.max(0, small - dt / 0.5) : 0;
    return small !== was || (on && night < 1) || (spot > 0 && spot < 1.2) || Math.abs(aimTo[0] - aim[0]) + Math.abs(aimTo[1] - aim[1]) > 0.01;
  }
  // a full stop's shape sits at the foot of its line; this moves it to the middle of its own little box
  const rot = (q, v) => { const c = cross(q, v), d = [c[0] + q[3] * v[0], c[1] + q[3] * v[1], c[2] + q[3] * v[2]], f = cross(q, d); return [v[0] + 2 * f[0], v[1] + 2 * f[1], v[2] + 2 * f[2]]; };
  [...slab, ...tower].forEach((l) => { Object.defineProperty(l, 'dyNow', { get() { return l.dy ? -rot(l.q, [0, l.dy, 0])[1] : 0; } }); });

  /* ---- the show ---- */
  let raf = 0, last = 0, scene = null, ready = false, world = null, C = null, messy = false, slow = 0, crawl = 0, frames = 0;
  let inside = false, more = false;   // one clock only: asking for a frame from inside a frame must never start a second one
  const go = () => { if (inside) { more = true; return; } if (!raf && ready) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  if (mood) addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !seen()) return; aimTo = [(e.clientX / innerWidth - 0.5) * 6, (0.5 - e.clientY / innerHeight) * 4]; go(); }, { passive: true });
  const seen = () => scrollY < hero.offsetTop + hero.offsetHeight - innerHeight;
  function tick(now) {
    raf = 0; const real = (now - last) / 1000, dt = Math.min(0.034, real || 0.016); last = now;
    if (!seen()) return; inside = true; more = false;
    if (frames > 20 && cap <= 1 && real > 0.05 && real < 0.2 && ++crawl === 70) try { localStorage.setItem('slow', Date.now()); } catch (e) {}   // under 20 frames a second even at the lowest sharpness: the light version next time
    if (++frames > 20 && real > 0.026 && real < 0.2) { if (++slow > 25 && cap > 1) { cap = Math.max(1, cap - 0.5); slow = 0; fit(); } } else slow = Math.max(0, slow - 1);
    let busy = shove(dt);
    if (scene) { busy = scene(dt) || busy; if (ring.r > touch()) [...slab, ...tower].forEach((l) => { if (l.show) clearOf(l.p, l.q, l.half); }); if (!scene) busy = true; }
    else if (world) { if (!carried && ring.r > touch()) lifted(true); busy = step(dt) || busy; }
    else if (done) tower.forEach((l) => { l.p = [...l.home]; clearOf(l.p, l.q, l.half); });
    { const a = flicker(dt), b = wobble(dt), c = dusk(dt); busy = a || b || c || busy; } shake *= Math.exp(-dt * 13); if (shake > 0.01) busy = true; else shake = 0;
    draw(); inside = false; if (busy || more) raf = requestAnimationFrame(tick);
  }
  /* PEOPLE is jelly. Each letter is a little spring, and whatever is standing on it rides up and down with it */
  const soft6 = tower.filter((l) => l.jelly), above = tower.filter((l) => l.row > soft6[0].row);
  const jiggle = (n) => soft6.forEach((l, i) => { l.jelly.v -= n * (0.8 + (i * 7 % 5) * 0.1); l.jelly.u += n * 0.35 * (i % 2 ? 1 : -1); });
  function wobble(dt) {
    let any = false;
    for (let n = 0; n < 3; n++) for (const l of soft6) { const j = l.jelly, t = dt / 3; j.v += (-420 * j.q - 4.6 * j.v) * t; j.q = Math.max(-0.34, Math.min(0.34, j.q + j.v * t)); j.u += (-260 * j.s - 4.2 * j.u) * t; j.s = Math.max(-0.45, Math.min(0.45, j.s + j.u * t)); }
    for (const l of soft6) { const j = l.jelly; if (Math.abs(j.q) + Math.abs(j.s) > 0.0015 || Math.abs(j.v) + Math.abs(j.u) > 0.03) any = true; else j.q = j.v = j.s = j.u = 0; }
    for (const a of above) { let sum = 0, w = 0; if (a.down) for (const l of soft6) { const o = Math.min(a.home[0] + a.half[0], l.home[0] + l.half[0]) - Math.max(a.home[0] - a.half[0], l.home[0] - l.half[0]); if (o > 0) { sum += o * l.jelly.q * l.half[1] * 2; w += o; } } a.ride = w ? sum / w : 0; }
    return any;
  }
  function flicker(dt) {
    let any = false;
    for (const l of tower) if (l.kind === 3) { if (l.zap > 0) { l.zap -= dt; any = true; const n = Math.sin(l.zap * 61 + l.i * 2.1) * Math.sin(l.zap * 23 + l.i); l.lit = l.zap <= 0 ? 1 : n > 0.12 ? 0.95 : n > -0.25 ? 0.35 : 0.06; } }
    return any;
  }
  // and now and then one letter of the sign flickers by itself, as old neon does
  (function buzz() {
    setTimeout(() => { const on = tower.filter((l) => l.kind === 3 && l.down && l.show && !(l.zap > 0)); if (on.length && !document.hidden && seen() && !carried) { on[Math.floor(Math.random() * on.length)].zap = 0.22 + Math.random() * 0.4; go(); } buzz(); }, 1800 + Math.random() * 3600);
  })();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const thud = (n) => { shake = Math.max(shake, n); go(); };

  /* the slap: air rushes out from under the page and takes the dust with it. Low rolling clouds from every edge that hits, which slow down, hang and thin out. */
  // the four corners of the page as it lies on the floor, so the dust can stay out from over it
  const rods = ['top:-60%', 'bottom:0'].map((css) => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;left:-45%;right:-45%;height:0;' + css; dull.appendChild(d); return d; });
  function sheet() {
    const o = pin.getBoundingClientRect(); return rods.flatMap((d) => { const r = d.getBoundingClientRect(); return [(r.left - o.left) / 2, (r.top - o.top) / 2, (r.right - o.left) / 2]; });
  }
  function burst(tip) {
    const c = document.createElement('canvas'), w = c.width = Math.round(pin.clientWidth / 2), h = c.height = Math.round(pin.clientHeight / 2), x = c.getContext('2d'), R = Math.random, size = Math.max(0.62, Math.min(1.15, w / 640)); c.className = 'dust'; pin.appendChild(c);
    const clouds = [0, 1, 2, 3, 4].map(() => {   // lumpy little clouds, lit from above, rather than round blurs
      const s = document.createElement('canvas'); s.width = s.height = 128; const g = s.getContext('2d');
      for (let i = 0; i < 46; i++) { const a = R() * 6.28, d = Math.sqrt(R()) * 36, px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d * 0.8, r = 9 + R() * 17, v = Math.round(196 + (64 - py) * 0.55 + R() * 16), f = g.createRadialGradient(px, py, 0, px, py, r); f.addColorStop(0, `rgba(${v + 6},${v},${v - 16},.26)`); f.addColorStop(1, `rgba(${v + 6},${v},${v - 16},0)`); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
      return s;
    });
    const floor = (cv.getBoundingClientRect().top - pin.getBoundingClientRect().top + cv.clientHeight) / 2, now0 = tip.currentTime, edge = (tip.currentTime = 2299, sheet()), back = edge[1], P = [], M = [], n = w < 320 ? 0.6 : 1;
    const add = (px, py, out, near) => { const k = 0.45 + near * 0.75, fast = 0.4 + R() * R() * 1.5; P.push({ x: px, y: py, vx: out * 210 * k * fast + (R() - 0.5) * 50, vy: -(14 + R() * 46) * k * (1.5 - fast * 0.4), r: (15 + R() * 21) * k * size, grow: 1.5 + R() * 1.5, a: R() * 6.28, va: (R() - 0.5) * 0.9, life: 1.5 + R() * 1.7, late: R() * 0.12, full: 0.45 + R() * 0.4, s: clouds[P.length % 5] }); };
    tip.currentTime = now0; let over = sheet();   // measured lying flat, then put back mid-bounce
    const at = (z) => [edge[0] + (edge[3] - edge[0]) * z, edge[2] + (edge[5] - edge[2]) * z];
    for (let i = 0; i < 84 * n; i++) { const u = R(); add(edge[0] + (edge[2] - edge[0]) * u, back + R() * 4, (u - 0.5) * 1.5, 0.3 + R() * 0.45); }   // behind the far edge, which hits hardest
    for (let i = 0; i < 64 * n; i++) { const right = i % 2, z = R() * R() * Math.min(1, (floor - back) / (edge[4] - back)); add(at(z)[right], back + (edge[4] - back) * z, (right ? 1 : -1) * (0.7 + R() * 0.8), 0.3 + z * 0.7); }   // and out from both sides
    for (let i = 0; i < 150 * n; i++) { const p = P[Math.floor(R() * P.length)]; M.push({ x: p.x, y: p.y, vx: p.vx * 1.3 + (R() - 0.5) * 60, vy: -(20 + R() * 130), s: 0.4 + R() * 0.7, life: 0.8 + R() * 1.9 }); }   // and the finest grains, barely there
    let t = 0, was = performance.now(); const step = (now) => {
      const dt = Math.min(0.034, Math.max(0.001, (now - was) / 1000)); was = now; t += dt; x.clearRect(0, 0, w, h); const drag = Math.exp(-dt * 2.6);
      for (const p of P) { const u = (t - p.late) / p.life; if (u < 0 || u > 1) continue; p.vx *= drag; p.vy = p.vy * drag - 3.2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt * (1 - u); const r = p.r * (0.55 + p.grow * (1 - Math.exp(-u * 3.2))); x.globalAlpha = Math.min(1, u * 16) * Math.pow(1 - u, 1.7) * p.full; x.setTransform(Math.cos(p.a), Math.sin(p.a), -Math.sin(p.a), Math.cos(p.a), p.x, p.y); x.drawImage(p.s, -r, -r, r * 2, r * 2); }
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#d2cab6'; x.globalAlpha = 1;
      for (const m of M) { const u = t / m.life; if (u > 1) continue; m.vx *= drag; m.vy = m.vy * drag + 9 * dt; m.x += m.vx * dt; m.y += m.vy * dt; x.globalAlpha = (1 - u) * 0.6; x.fillRect(m.x, m.y, m.s * 1.6, m.s * 1.6); }
      x.globalAlpha = 1; x.globalCompositeOperation = 'destination-out'; if (t < 0.6) over = sheet(); x.beginPath(); x.moveTo(over[0], over[1]); x.lineTo(over[2], over[1]); x.lineTo(over[5], over[4]); x.lineTo(over[3], over[4]); x.fill(); x.globalCompositeOperation = 'source-over';   // the page is in the way: nothing shows through it
      if (t < 3.3) requestAnimationFrame(step); else c.remove();
    };
    requestAnimationFrame(step);
  }
  const FLAT = 'rotateX(90deg)'; let fell = null;
  function collapse() {   // the dull page tips over backwards and lands flat, like a stage set
    if (fell) return fell; if (!dull.isConnected) return fell = Promise.resolve();
    fit(); root.classList.add('wreck');
    const a = dull.animate([{ transform: 'rotateX(0deg)', easing: 'cubic-bezier(.55,0,.9,.45)' }, { transform: FLAT, offset: 0.86, easing: 'ease-out' }, { transform: 'rotateX(87.8deg)', offset: 0.92, easing: 'ease-in' }, { transform: FLAT }], { duration: 2300, fill: 'forwards' });
    setTimeout(() => sound('snap', 0.9, 1, 0), 1420);
    setTimeout(() => {
      sound('slam', 1, 1, 0); root.classList.add('fallen'); pin.animate([{ translate: '0 0' }, { translate: '0 11px' }, { translate: '0 -6px' }, { translate: '0 3px' }, { translate: '0 0' }], { duration: 260 });
      burst(a);
    }, 1978);
    return fell = a.finished.catch(() => {});
  }
  /* Whole lines slam down, one at a time, each in one solid piece. As a line lands its letters jump and rattle on their own, then sit still. */
  function rain(set, gap, landed, knock) {
    const r = (i, n) => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1, fall = 0.52, from = tower.height + 4, rest = 0.42, rows = [];
    set.forEach((l, i) => { const o = rows[l.row] = rows[l.row] || { n: l.row, L: [], t: -l.row * gap, thru: knock && l.row === 0 ? 0.13 : 0, lean: (l.row % 2 ? -1 : 1) * 0.055 }; o.L.push({ l, up: 0.07 + r(i, 1) * 0.15, tip: (r(i, 2) - 0.5) * 0.16, late: r(i, 3) * 0.05 }); });
    return (dt) => {
      let any = false;
      for (const o of rows) {
        o.t += dt; const t = o.t; if (t < 0) { any = true; continue; } const u = t - fall - o.thru; let y = 0, a = 0;
        if (t < fall) { const k = t / fall, low = o.thru ? slab.height : 0; y = low + (1 - k * k) * (from - low); a = o.lean * (1 - k * k); any = true; }
        else if (u < 0) { const k = (t - fall) / o.thru; y = slab.height * (1 - k * (0.4 + 0.6 * k)); any = true; }
        else if (!o.hit) { o.hit = true; landed(o); }
        for (const b of o.L) {
          const l = b.l; l.show = true; l.sc = 1; let up = 0, tip = a; const v = (u - b.late) / (rest - 0.05);
          if (u >= 0 && u < rest) { any = true; if (v > 0 && v < 0.62) { const k = v / 0.62; up = 4 * b.up * k * (1 - k); tip = b.tip * Math.sin(k * Math.PI); } else if (v >= 0.62 && v < 1) { const k = (v - 0.62) / 0.38; up = b.up * 0.6 * k * (1 - k); } }
          const x = l.home[0]; l.p = [x * Math.cos(a), l.home[1] + y + x * Math.sin(a) + up + (u >= 0 ? Math.abs(Math.sin(tip)) * l.half[0] * 0.9 : 0), 0]; l.q = [0, 0, Math.sin(tip / 2), Math.cos(tip / 2)];
        }
      }
      return any;
    };
  }
  /* ---- sound: one thump per landing. Browsers only allow it after a click, tap or key, and the little button turns it off ---- */
  const AC = window.AudioContext || window.webkitAudioContext, mute = document.getElementById('sound'), clips = {}; let ac = null, out = null, quiet = false;
  try { quiet = localStorage.getItem('quiet') === '1'; } catch (e) {}
  const label = () => { mute.setAttribute('aria-pressed', String(!quiet)); mute.textContent = quiet ? 'Sound off' : 'Sound on'; };
  const MADE = ['wood', 'steel', 'skin', 'steel'], raw = {}, LEN = { slam: 0.68, snap: 0.4, word: 0.7, clatter: 2.1, wood: 0.64, steel: 0.9, skin: 0.4, china: 0.48, smash: 1.15 }, fetchSounds = () => { if (AC && !quiet) for (const n of ['slam', 'snap', 'word', 'clatter', 'china', 'smash', ...MADE]) raw[n] = raw[n] || fetch('/new-hero/home/' + n + '.mp3').then((r) => r.ok ? r.arrayBuffer() : Promise.reject()); Object.values(raw).forEach((p) => p.catch(() => {})); };
  function listen() {
    if (!AC || quiet) return; if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    ac = new AC(); out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    fetchSounds(); for (const n in raw) raw[n].then((b) => ac.decodeAudioData(b.slice(0))).then((b) => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < 0.1) i++; b.from = Math.max(0, i / b.sampleRate - 0.004); clips[n] = b; }).catch(() => {});
  }
  function sound(name, loud, pitch, x) {
    if (quiet || !ac || ac.state !== 'running' || !clips[name] || document.hidden || !seen()) return;
    const a = ac.createBufferSource(), g = ac.createGain(); a.buffer = clips[name]; a.playbackRate.value = pitch; g.gain.value = loud; a.connect(g);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, x / (W / 2) * 0.6)); g.connect(p); p.connect(out); } else g.connect(out); const t = ac.currentTime, len = LEN[name] || 0.3; g.gain.setValueAtTime(loud, t + len * 0.7); g.gain.linearRampToValueAtTime(0, t + len); a.start(t, clips[name].from); a.stop(t + len); if (window.heard) heard.push([name, +loud.toFixed(2), +pitch.toFixed(2), Math.round(performance.now())]);
  }
  const land = (o) => { thud(0.34); const k = o.L[0].l.kind; if (k === 3) o.L.forEach((b) => { b.l.zap = 0.45 + b.l.i * 0.035; });
    if (k === 4) { sound('china', 1, 0.94 + (o.n % 2) * 0.1, 0); return; } sound(MADE[k], 1, 1, 0); o.L.forEach((b) => { b.l.down = true; }); if (k === 2) jiggle(4.2); else if (k !== 3) jiggle(3); };   // one word, one sound, its own
  /* letters knocking about: each one makes its own material's noise, as loud as the hit, and never so many at once that it turns to mush */
  let lastBump = 0;
  function bump(l, hard) {
    const now = performance.now(); if (hard < 2.6 || now - lastBump < 55 || now - (l.rang || 0) < 220) return; lastBump = l.rang = now; if (l.kind === 3 && hard > 4) l.zap = Math.max(l.zap, 0.3);
    sound(l.kind === 4 ? 'china' : MADE[l.kind], Math.min(0.85, 0.24 + (hard - 2.6) / 15), 0.9 + Math.random() * 0.22 + (1 - Math.min(1, l.half[0])) * 0.15, l.p[0]);
  }
  const play = (f) => new Promise((ok) => { scene = (dt) => { if (f(dt)) return true; ok(); return false; }; go(); });
  let fired = false, done = false, free = false;
  async function show(withSlab) {
    if (withSlab) {
      await collapse();
      await play(rain(slab, 0.55, land)); await wait(900);   // long enough to read it
      places(); await build(true);
    } else await build();
    done = true; root.classList.remove('intro', 'fallen'); try { sessionStorage.setItem('seen-intro', '1'); } catch (e) {}
    C = C || await physics; if (C) { if (!world) wake(); cv.classList.add('live'); }
  }
  async function build(knock) {
    free = true; root.classList.remove('intro', 'fallen');   // from here on people can scroll away whenever they like
    const fall = rain(tower, knock ? 0.5 : 0.3, land, knock);
    await play(knock ? (dt) => { const any = fall(dt); return hit(dt) || any; } : fall);
    scene = null; if (!knock) slab.forEach((l) => { l.show = false; }); tower.forEach((l) => { if (!l.down) { l.down = true; } l.p = [...l.home]; l.q = [0, 0, 0, 1]; l.show = true; }); go();
  }
  const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const turn = (ax, a) => { const n = Math.sin(a / 2); return [ax[0] * n, ax[1] * n, ax[2] * n, Math.cos(a / 2)]; };
  const reach = (q, h) => { const x = rot(q, [h[0], 0, 0]), y = rot(q, [0, h[1], 0]), z = rot(q, [0, 0, h[2]]); return [0, 1, 2].map((i) => Math.abs(x[i]) + Math.abs(y[i]) + Math.abs(z[i])); };   // half the space a turned letter takes up
  /* Where each of the first words ends up. Worked out for this screen: on the floor, in view, not touching each other, and never in front of the headline. */
  function places() {
    let seed = 41; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, E = dist + DEEP / 2, put = [];
    const see = (x, y, z) => [(x - 0.2) / (E - z) / tx, (y - eye) / (E - z) / ty + shift];
    const box = (p, r) => { let a = [9, 9, -9, -9]; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const [x, y] = see(p[0] + i * r[0], p[1] + j * r[1], p[2] + k * r[2]); a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)]; } return a; };
    const f = DEEP / 2, [L, B] = see(-W / 2, 0, f), [T, U] = see(W / 2 + 0.1, tower.height, f), both = (a) => Math.max(0, Math.min(a[2], T + 0.015) - Math.max(a[0], L - 0.015)) * Math.max(0, Math.min(a[3], U) - Math.max(a[1], B - 0.01));
    for (const [n0, l] of slab.entries()) for (const [n1, c] of l.bits.entries()) {   // every piece lies flat somewhere, mostly pattern side up
      let best = null; const up = (c.kind === 5) === (n1 % 4 > 0) ? -1 : 1, flat = qmul(turn([0, 1, 0], rnd() * 6.283), turn([1, 0, 0], up * Math.PI / 2)), q = qmul(turn(norm([rnd() - 0.5, 0, rnd() - 0.5]), 0.05 + rnd() * 0.16), flat), r = reach(q, c.half);
      for (let n = 0; n < 46; n++) {
        const z = rnd() < 0.72 ? f + r[2] * 0.6 + rnd() * rnd() * dist * 0.34 : -rnd() * 3.2, edge = (E - z) * tx, x = rnd() < 0.5 ? l.home[0] * 1.25 + (rnd() - 0.5) * 7 : (rnd() * 2 - 1) * edge; if (Math.abs(z) < f + r[2] * 0.6 && Math.abs(x) < W / 2 + r[0] + 0.15) continue;
        const p = [x, r[1] * 0.96, z], a = box(p, r); if (z > 0 && both(a) > 0) continue; if (a[1] < -1.04 || Math.abs(x) > edge * 1.05) continue;
        let near = 0; for (const o of put) { const d = Math.hypot(o.p[0] - x, o.p[2] - z), s = (o.r[0] + r[0] + o.r[2] + r[2]) * 0.42; if (d < s) near += 1 - d / s; }
        const score = -near - Math.abs(x - l.home[0]) * 0.05 - (z < 0 ? 0.25 : 0) + rnd() * 0.2; if (!best || score > best.score) best = { score, p, q, r };
      }
      if (!best) best = { p: [l.home[0] + (rnd() - 0.5) * 2, r[1], -3 - rnd() * 4], q, r }; put.push(best); c.to = best; c.time = 0.75 + rnd() * 0.55; c.high = 0.25 + rnd() * 1.5; c.ax = norm([rnd() - 0.5, rnd() * 0.5, rnd() - 0.5]); c.way = (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 2));
    }
  }
  /* A falling letter touches a china one: it bursts, and every piece tumbles to its own spot */
  let smashed = 0, clinks = 0, clink = 0;
  function smash(l) {
    l.show = false; l.gone = true; if (!smashed++) { sound('smash', 1, 1, 0); } thud(0.22);
    l.bits.forEach((c) => { c.show = true; c.t = 0; c.q = [...l.q]; c.p = c.at.map((v, i) => v + l.p[i]); c.from = [...c.p]; });
  }
  function hit(dt) {
    const falling = tower.filter((l) => l.row === 0 && l.show); let any = false;
    for (const l of slab) if (!l.gone) { any = true; if (falling.some((o) => Math.abs(o.p[0] - l.p[0]) < o.half[0] + l.half[0] - 0.12 && o.p[1] - o.half[1] < l.p[1] + l.half[1] - 0.02)) smash(l); }
    for (const l of slab) if (!l.gone && l.row && !slab.some((o) => !o.gone && !o.row)) smash(l);   // nothing left to stand on
    for (const c of bits) {
      if (!c.show || c.t >= c.time) continue; any = true; const was = c.t / c.time; c.t = Math.min(c.time, c.t + dt); const u = c.t / c.time; if (was < 0.66 && u >= 0.66 && clinks < 7 && c.time > 0.95 && performance.now() - clink > 75) { clinks++; clink = performance.now(); sound('china', 0.2, 1.7 + (clinks * 0.37) % 0.8, c.to.p[0]); }   // a few stray clinks
      const e = 1 - Math.pow(1 - u, 1.9), to = c.to, down = 0.66, h0 = Math.max(0, c.from[1] - to.p[1]);
      const k = u / down, air = u < down ? h0 * (1 - k * k) + 4 * c.high * k * (1 - k) : u < 0.88 ? 4 * 0.2 * ((u - down) / 0.22) * (1 - (u - down) / 0.22) : 0, w = Math.min(1, u / 0.88), e2 = w * w * (3 - 2 * w);
      const m = to.q[3] < 0 ? to.q.map((v) => -v) : to.q, q = [0, 1, 2, 3].map((i) => m[i] * e2 + (i === 3 ? 1 - e2 : 0)), n = Math.hypot(...q) || 1; c.q = qmul(turn(c.ax, c.way * Math.PI * 2 * w), q.map((v) => v / n));
      c.p = [c.from[0] + (to.p[0] - c.from[0]) * e, Math.max(reach(c.q, c.half)[1] * 0.96, to.p[1] + air), c.from[2] + (to.p[2] - c.from[2]) * e];
      if (u === 1) { c.p = [...to.p]; c.q = [...to.q]; c.home = [...to.p]; }
    }
    return any;
  }

  /* ---- knocking it over ---- */
  const bodies = [], sides = []; let held = null, acc = 0, calmFor = 0;
  function wake() {
    world = new C.World({ gravity: new C.Vec3(0, -30, 0) }); world.allowSleep = true; world.solver.iterations = 12; world.broadphase = new C.SAPBroadphase(world);
    world.defaultContactMaterial.friction = 0.32; world.defaultContactMaterial.restitution = 0.12; world.defaultContactMaterial.contactEquationStiffness = 5e7;
    const wall = (x, y, z, ax, ang) => { const b = new C.Body({ mass: 0, shape: new C.Plane() }); b.position.set(x, y, z); b.quaternion.setFromAxisAngle(new C.Vec3(...ax), ang); world.addBody(b); return b; };
    const side = Math.max(W / 2 + 0.7, dist * tx * 1.24); wall(0, 0, 0, [1, 0, 0], -Math.PI / 2); sides.push(wall(-side, 0, 0, [0, 1, 0], Math.PI / 2), wall(side, 0, 0, [0, 1, 0], -Math.PI / 2)); sides.forEach((b) => { b.out = b.position.x; }); wall(0, 0, -13, [0, 1, 0], 0); wall(0, 0, Math.min(5.5, dist * 0.42), [0, 1, 0], Math.PI);
    [...tower, ...slab.filter((l) => l.show)].forEach((l) => { const b = new C.Body({ mass: l.half[0] * l.half[1] * 1.6, shape: new C.Box(new C.Vec3(l.half[0], l.half[1], l.half[2])), linearDamping: 0.05, angularDamping: 0.12, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.35 }); l.rest = l.rest || [0, 0, 0, 1]; b.position.set(...l.home); b.quaternion.set(...l.rest); world.addBody(b); b.sleep(); b.letter = l; l.body = b; bodies.push(b);
      b.addEventListener('collide', (e) => { if (messy || carried) bump(l, Math.abs(e.contact.getImpactVelocityAlongNormal())); }); });
  }
  function step(dt) {
    if (held) { const b = held.b, p = b.position.vadd(b.quaternion.vmult(held.at)), v = held.to.vsub(p).scale(14), n = v.length(); if (n > 38) v.scale(38 / n, v); b.velocity.copy(v); b.angularVelocity.scale(0.9, b.angularVelocity); }
    steps(dt); let still = !held; bodies.forEach((b) => { follow(b.letter); if (b.sleepState !== 2) still = false; });
    calmFor = held || bodies.some((b) => b.velocity.lengthSquared() > 0.05) ? 0 : calmFor + dt; if (calmFor > 1.2) { bodies.forEach((b) => b.sleep()); still = true; }
    return !still;
  }
  function steps(dt) { acc += dt; let n = 0; while (acc >= 1 / 60 && n++ < 3) { world.step(1 / 60); if (carried) lift(); acc -= 1 / 60; } if (n > 2) acc = 0; }
  function follow(l) { const b = l.body; l.p = [b.position.x, b.position.y, b.position.z]; l.q = [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]; const j = l.jelly, v = b.velocity; if (j) { const o = j.was || [0, 0], x = v.x - o[0], y = v.y - o[1]; if (Math.abs(y) > 1.2) j.v -= Math.min(9, Math.abs(y)) * 0.45; if (Math.abs(x) > 0.4) j.u -= Math.max(-9, Math.min(9, x)) * 0.5; j.was = [v.x, v.y]; } }
  /* the next section's circle comes up through the floor and carries the letters off the top */
  const EDGES = []; for (let a = 0; a < 3; a++) for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, -0.5, 0, 0.5, 1]) { const v = [0, 0, 0]; v[a] = k; v[(a + 1) % 3] = i; v[(a + 2) % 3] = j; EDGES.push(v); }
  const touch = () => ring.y - ch - 12;   // how big the circle is when it reaches the floor
  /* the circle is flat on the screen and the letters are not, so: find where each letter is on the screen, and move it until all of it is outside */
  function clearOf(p, q, h) {
    const f = ch / 2 / ty, oy = ring.y - ch / 2 + shift * ch / 2, ox = ring.x - cw / 2, rad = ring.r + 5; let mx = 0, my = 0;
    const pts = EDGES.map((c) => rot(q, [c[0] * h[0], c[1] * h[1], c[2] * h[2]]));
    for (let n = 0; n < 6; n++) {
      let best = 1e9, X = 0, Y = 0, Z = 1;
      for (const c of pts) { const z = dist + DEEP / 2 - p[2] - c[2], x = (p[0] + c[0] - 0.2) / z * f - ox, y = (p[1] + c[1] - eye) / z * f + oy, d = x * x + y * y; if (d < best) { best = d; X = x; Y = y; Z = z; } }
      if (best >= rad * rad) break;
      const cx = (p[0] - 0.2) / Z * f - ox, l = Math.hypot(cx, rad) || 1; let ux = cx / l * 0.75, uy = 1; const m = Math.hypot(ux, uy); ux /= m; uy /= m;   // mostly up, a little outwards
      const b = X * ux + Y * uy, t = (-b + Math.sqrt(Math.max(0, b * b - best + rad * rad)) + 0.5) * Z / f; p[0] += ux * t; p[1] += uy * t; mx += ux * t; my += uy * t;
    }
    return mx || my ? [mx, my] : null;
  }
  /* broken china is light: the circle shoves it, so pieces kick up, tumble, skid and get bulldozed out to both sides. They go back to where they fell when the circle does */
  let awake = false, rang = 0;
  function shove(dt) {
    const on = ring.r > touch(); if (!on && !awake) return false;
    const f = ch / 2 / ty, oy = ring.y - ch / 2 + shift * ch / 2, ox = ring.x - cw / 2; let any = false, now = performance.now();
    for (const c of bits) {
      if (!c.home) continue;
      if (!on) {   // home again, in one little hop
        if (!c.v && c.back === undefined) continue; if (c.back === undefined) { c.back = 0; c.was = [c.p, c.q]; c.v = null; }
        c.back = Math.min(1, c.back + dt / (0.45 + (c.room || 0) * 0.3)); const u = c.back, e = u * u * (3 - 2 * u), [p, q] = c.was, d = q.reduce((a, v, n) => a + v * c.to.q[n], 0) < 0 ? -1 : 1, m = q.map((v, n) => v * (1 - e) + c.to.q[n] * d * e), l = Math.hypot(...m) || 1;
        c.q = m.map((v) => v / l); c.p = p.map((v, n) => v + (c.home[n] - v) * e); c.p[1] = Math.max(c.p[1] + 4 * 0.35 * u * (1 - u), reach(c.q, c.half)[1] * 0.96); if (u === 1) { c.p = [...c.home]; c.q = [...c.to.q]; c.back = undefined; } any = true; continue;
      }
      c.back = undefined; if (c.room === undefined) { c.room = Math.random() * Math.random(); c.tip = norm([Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5]); }
      const Z = dist + DEEP / 2 - c.p[2], k = Z / f, X = (c.p[0] - 0.2) / k - ox, Y = (c.p[1] - eye) / k + oy, d = Math.hypot(X, Y) || 1, rad = ring.r + 5 + (c.to.r[0] * 0.8 + c.room * (tall ? 0.7 : 1.3)) / k * Math.min(1, (ring.r - touch()) / 90), side = X < 0 ? -1 : 1;
      if (!c.v && d > rad) continue; if (!c.v) { c.v = [0, 0, 0]; c.w = [0, 0, 0]; }
      const v = c.v, w = c.w; let hit = false;
      if (d < rad) {   // pushed: mostly sideways, partly up
        let ux = side * 0.8 + X / d * 0.5, uy = Math.max(0.12, Y / d * 0.55); const l = Math.hypot(ux, uy); ux /= l; uy /= l; const b = X * ux + Y * uy, t = (-b + Math.sqrt(Math.max(0, b * b - d * d + rad * rad))) * k, go2 = Math.min(13, t / dt * 0.55), out = v[0] * ux + v[1] * uy;
        const m = Math.min(t, 16 * dt + t * 0.35); c.p[0] += ux * m; c.p[1] += uy * m; hit = true;
        if (out < go2) { const g = go2 - out; v[0] += ux * g; v[1] += uy * g + g * (0.12 + c.room * 0.55); v[2] += (c.tip[2]) * g * 0.35; const s = g * (0.5 + c.room * 0.9); w[0] += c.tip[0] * s; w[1] += c.tip[1] * s; w[2] += c.tip[2] * s - side * g * 0.45; const n = Math.hypot(...w); if (n > 13) for (let a = 0; a < 3; a++) w[a] *= 13 / n; }
      }
      v[1] -= 24 * dt; for (let a = 0; a < 3; a++) c.p[a] += v[a] * dt; const sp = Math.hypot(...w); if (sp > 0.01) c.q = qmul(turn(w.map((a) => a / sp), sp * dt), c.q);
      const low = reach(c.q, c.half)[1] * 0.96;
      if (c.p[1] <= low) {
        if (v[1] < -3.2 && now - rang > 120 && Math.abs(X) < cw / 2) { rang = now; sound('china', Math.min(0.2, 0.05 - v[1] * 0.012), 1.7 + c.room * 0.9, c.p[0]); }
        c.p[1] = low; v[1] = v[1] < -1.2 ? -v[1] * 0.34 : 0; const g = Math.exp(-dt * 5); v[0] *= g; v[2] *= g; for (let a = 0; a < 3; a++) w[a] *= Math.exp(-dt * 7);
        if (sp < 4) { const e = 1 - Math.exp(-dt * 9), dd = c.q.reduce((a, q, n) => a + q * c.to.q[n], 0) < 0 ? -1 : 1, m = c.q.map((q, n) => q * (1 - e) + c.to.q[n] * dd * e), l = Math.hypot(...m) || 1; c.q = m.map((q) => q / l); }   // and flops flat
      }
      if (hit || c.p[1] > low + 0.02 || Math.hypot(...v) > 0.08 || sp > 0.15) any = true;
    }
    awake = on || any; return any;
  }
  let ring = { r: 0, x: 0, y: 1e9 }, carried = false;
  function lifted(on) { carried = on; if (on) sound('clatter', 0.8, 1, 0); if (on) tower.forEach((l) => { l.down = false; }); sides.forEach((b) => { b.position.x = b.out * (on ? 60 : 1); b.aabbNeedsUpdate = true; }); if (on) { bodies.forEach((b) => b.wakeUp()); calmFor = 0; } }
  function lift() {
    bodies.forEach((b, i) => {
      const p = [b.position.x, b.position.y, b.position.z], m = clearOf(p, [b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w], b.letter.half); if (!m) return;
      const far = Math.hypot(...m), ux = m[0] / far, uy = m[1] / far, v = b.velocity, out = v.x * ux + v.y * uy, want = Math.min(16, far * 22); b.wakeUp(); b.position.x = p[0]; b.position.y = p[1];
      v.x = (v.x - out * ux) * 0.94 + Math.max(out, want) * ux; v.y = (v.y - out * uy) * 0.94 + Math.max(out, want) * uy; v.z *= 0.9;
      if (far > 0.04) { b.angularVelocity.z += Math.sin(i * 12.9) * 0.35; b.angularVelocity.x += Math.cos(i * 7.3) * 0.25; }
    });
  }
  addEventListener('hero-circle', (e) => {
    const was = ring.r; ring = e.detail; if (!ch) return;
    if (carried && ring.r < was && ring.r <= touch() && !scene) { lifted(false); rebuild(); }
    else if (carried && !scene) { calmFor = 0; bodies.forEach((b) => b.wakeUp()); }
    if (carried || scene || awake || ring.r > touch() || (!world && done)) go();
  });
  const rouse = () => { tower.forEach((l) => { l.down = false; }); bodies.forEach((b) => b.wakeUp()); calmFor = 0; go(); if (!messy) { messy = true; again.hidden = false; window.gc && gc('home/tower', 'Knocked the tower'); } };
  function ray(e) { const b = cv.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width * 2 - 1) * tx, y = (1 - (e.clientY - b.top) / b.height * 2 - shift) * ty; return norm([0, 1, 2].map((i) => cam.x[i] * x + cam.y[i] * y - cam.z[i])); }
  function pick(e) {
    if (!world || scene || !cam) return null; const d = ray(e); let best = null;
    for (const b of bodies) {
      const q = [-b.quaternion.x, -b.quaternion.y, -b.quaternion.z, b.quaternion.w], o = rot(q, [cam.e[0] - b.position.x, cam.e[1] - b.position.y, cam.e[2] - b.position.z]), r = rot(q, d), h = b.letter.half; let a = 0, z = 1e9;
      for (let i = 0; i < 3; i++) { const t1 = (-h[i] - o[i]) / r[i], t2 = (h[i] - o[i]) / r[i]; a = Math.max(a, Math.min(t1, t2)); z = Math.min(z, Math.max(t1, t2)); }
      if (a < z && (!best || a < best.t)) best = { b, t: a, at: new C.Vec3(o[0] + r[0] * a, o[1] + r[1] * a, o[2] + r[2] * a), d };
    }
    return best;
  }
  let down = null;
  cv.addEventListener('pointerdown', (e) => { const h = pick(e); if (!h) return; down = { h, x: e.clientX, y: e.clientY, id: e.pointerId }; if (e.pointerType === 'mouse') e.preventDefault(); });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' && done && seen()) { if (!down) cv.classList.toggle('over', e.target === cv && !!pick(e)); }
    if (!down || e.pointerId !== down.id) return;
    if (!held) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} held = { b: down.h.b, at: down.h.at, t: down.h.t, to: new C.Vec3() }; cv.classList.add('hold'); rouse(); }
    const d = ray(e), t = held.t - 0.6; held.to.set(cam.e[0] + d[0] * t, Math.max(0.3, cam.e[1] + d[1] * t), cam.e[2] + d[2] * t);
  });
  const let_go = (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (!held && e.type === 'pointerup') { const { b, at, d } = down.h; rouse(); const hit = b.position.vadd(b.quaternion.vmult(at));   // a punch: everything near it goes flying
      bodies.forEach((o) => { const a = o.position.vsub(hit), far = a.length(), k = Math.exp(-far * far / 7); if (k < 0.03) return; a.scale(1 / (far || 1), a); const r = () => (Math.random() - 0.5) * 9 * k; o.velocity.set(o.velocity.x + (d[0] * 13 + a.x * 8) * k, o.velocity.y + (a.y * 5 + 6) * k, o.velocity.z + (d[2] * 13) * k); o.angularVelocity.set(o.angularVelocity.x - 5 * k + r(), o.angularVelocity.y + r(), o.angularVelocity.z + r()); }); thud(0.3); const l = b.letter; l.rang = performance.now(); sound(l.kind === 4 ? 'china' : MADE[l.kind], 0.9, 1, l.p[0]); }
    down = held = null; cv.classList.remove('hold');
  };
  addEventListener('pointerup', let_go); addEventListener('pointercancel', let_go);
  again.addEventListener('click', rebuild);
  function rebuild() {   // every letter flies home
    if (scene || !world) return; down = held = null; again.hidden = true; messy = false; let t = 0;
    const all = bodies.map((b) => b.letter), from = all.map((l) => ({ p: [...l.p], q: l.q.reduce((a, v, i) => a + v * l.rest[i], 0) < 0 ? l.q.map((v) => -v) : [...l.q], d: l.row * 0.09 + l.i * 0.012 }));
    scene = (dt) => {
      t += dt; let any = false; all.forEach((l, i) => { const f = from[i], k = Math.min(1, Math.max(0, (t - f.d) / 0.5)), e = 1 - Math.pow(1 - k, 3); if (k < 1) any = true; l.p = f.p.map((v, a) => v + (l.home[a] - v) * e + (a === 1 ? Math.sin(k * Math.PI) * 1.2 : a === 2 ? Math.sin(k * Math.PI) * 2.4 : 0)); const q = f.q.map((v, a) => v * (1 - e) + l.rest[a] * e), n = Math.hypot(...q); l.q = q.map((v) => v / n); });
      if (!any) { bodies.forEach((b) => { b.position.set(...b.letter.home); b.quaternion.set(...b.letter.rest); b.velocity.setZero(); b.angularVelocity.setZero(); b.sleep(); }); all.forEach((l) => { l.p = [...l.home]; l.q = [...l.rest]; }); tower.forEach((l) => { l.down = true; }); jiggle(3); scene = null; thud(0.3); sound('word', 0.7, 1, 0); }
      return any;
    }; go();
  }

  /* ---- set it off: the first scroll, tap or key, or by itself ---- */
  let asked = false, locked = false, moved = 0, was = null;
  const roam = (e) => { if (e.pointerType !== 'mouse') return; if (was) moved += Math.hypot(e.clientX - was[0], e.clientY - was[1]); was = [e.clientX, e.clientY]; if (moved > 700 && !locked) { removeEventListener('pointermove', roam); fire(); } };   // a proper move of the mouse, not a nudge
  for (const n of ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend']) addEventListener(n, (e) => { if (e.target !== mute) listen(); }, { passive: true });
  label(); mute.addEventListener('click', (e) => { e.stopPropagation(); quiet = !quiet; try { localStorage.setItem('quiet', quiet ? '1' : '0'); } catch (x) {} label(); if (quiet) { if (ac) ac.suspend(); } else listen(); });
  const fire = async () => { if (fired) return; asked = true; if (!ready) { collapse(); return; } fired = true; show(intro); };
  const hold = (e) => { if (done || free || !intro) return; if (e.cancelable && !e.ctrlKey) e.preventDefault(); fire(); };
  const key = (e) => { if (done || free || e.metaKey || e.ctrlKey || e.altKey) return; if ([' ', 'ArrowDown', 'ArrowUp', 'PageDown', 'End'].includes(e.key)) e.preventDefault(); fire(); };
  if (intro) {
    addEventListener('wheel', hold, { passive: false }); addEventListener('touchmove', hold, { passive: false }); addEventListener('pointerdown', (e) => { if (e.target !== mute) fire(); }); addEventListener('keydown', key); addEventListener('pointermove', roam, { passive: true });
    // no website can play sound before a click, so a naff pop-up asks for one. If the browser already allows sound (or it is switched off), there is nothing to wait for
    listen(); setTimeout(() => { if (quiet || !AC || (ac && ac.state === 'running')) { setTimeout(fire, 400); return; } locked = true; dull.classList.add('nag'); setTimeout(fire, 5000); }, 1100); setTimeout(() => { if (!ready) { done = true; collapse().then(bail); } }, 9000);
  } else { root.classList.add('wreck'); dull.style.transform = FLAT; }
  file.then((files) => {
    if (!root.classList.contains('three')) return; setup(files); fit(); ready = true; if (intro) fetchSounds(); new ResizeObserver(() => { fit(); go(); }).observe(cv); addEventListener('scroll', () => { if (seen() && (scene || (world && bodies.some((b) => b.sleepState !== 2)))) go(); }, { passive: true });
    if (!intro || asked) { fired = true; show(intro); }
  }).catch(() => { done = true; collapse().then(bail); });
  cv.addEventListener('webglcontextlost', bail);
  } catch (e) { bail(); console.error(e); }   // whatever goes wrong, people see the real headline
})();
