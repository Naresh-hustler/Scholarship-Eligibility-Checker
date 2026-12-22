'use strict';

const assert = require('node:assert/strict');
const {
  initDatabase,
  closeDatabase,
  matchSchemes,
  validateCheckInput,
  getStats,
  browseSchemes
} = require('../db');

function runCheck(label, input) {
  const checked = validateCheckInput(input);
  assert.equal(checked.ok, true, `${label}: expected valid input, got ${JSON.stringify(checked.errors)}`);
  return matchSchemes(checked.value).map((s) => s.name);
}

initDatabase();

try {
  // Stats sanity check
  const stats = getStats();
  assert.equal(stats.total, 34, 'Expected 34 schemes total');
  assert.equal(stats.government, 12);
  assert.equal(stats.welfare, 6);
  assert.equal(stats.private, 16);
  assert.equal(stats.featured.length, 3);
  console.log('PASS Stats:', { total: stats.total, govt: stats.government, welfare: stats.welfare, private: stats.private });

  // Test Case 1: Female, BE/BTech, ₹6,00,000, General, Karnataka, no ticks -> Pragati only
  const tc1 = runCheck('Test Case 1', {
    course: 'BE/BTech',
    gender: 'Female',
    income: 600000,
    category: 'General',
    state: 'Karnataka',
    disability: false,
    top20: false
  });
  assert.deepEqual(tc1, ['AICTE Pragati Scholarship for Girl Students']);
  console.log('PASS Test Case 1:', tc1);

  // Test Case 2: Male, BE/BTech, ₹4,00,000, SC, Karnataka, 80th percentile ticked -> PM-USP and SSP
  const tc2 = runCheck('Test Case 2', {
    course: 'BE/BTech',
    gender: 'Male',
    income: 400000,
    category: 'SC',
    state: 'Karnataka',
    disability: false,
    top20: true
  });
  assert.deepEqual(tc2, [
    'PM-USP Central Sector Scheme of Scholarship',
    'Karnataka SSP Post-Matric Scholarship'
  ]);
  console.log('PASS Test Case 2:', tc2);

  // Test Case 3: General category, income ₹9,00,000 -> no matches across all combinations
  const courses = ['PUC', 'technical diploma', 'BE/BTech', 'other degree', 'postgraduate'];
  const genders = ['Female', 'Male', 'Other'];
  const states = ['Karnataka', 'other'];
  for (const course of courses) {
    for (const gender of genders) {
      for (const state of states) {
        for (const disability of [false, true]) {
          for (const top20 of [false, true]) {
            const matches = runCheck('Test Case 3', {
              course,
              gender,
              income: 900000,
              category: 'General',
              state,
              disability,
              top20
            });
            assert.equal(matches.length, 0, `Expected 0 matches for General/9L (${course}, ${gender}, ${state}, disability=${disability}, top20=${top20})`);
          }
        }
      }
    }
  }
  console.log('PASS Test Case 3: General + ₹9,00,000 -> 0 matches across all 120 combinations');

  // Private scholarships unlocked via new criteria
  const meritGirls = runCheck('Merit 85+ Girls BE/BTech', {
    course: 'BE/BTech',
    gender: 'Female',
    income: 500000,
    category: 'General',
    state: 'Karnataka',
    schemeType: 'private',
    merit85: true
  });
  assert.ok(meritGirls.includes('Kotak Kanya Scholarship'));
  assert.ok(meritGirls.includes("L'Oréal India For Young Women in Science Scholarship"));
  assert.equal(meritGirls.length, 2);
  console.log('PASS Private merit85 filter:', meritGirls);

  const govtSchoolGirls = runCheck('Govt school Karnataka girl', {
    course: 'BE/BTech',
    gender: 'Female',
    income: 200000,
    category: 'General',
    state: 'Karnataka',
    schemeType: 'private',
    govtSchool: true
  });
  assert.ok(govtSchoolGirls.includes('Siemens Scholarship Program'));
  assert.ok(govtSchoolGirls.includes('Santoor Scholarship Programme'));
  assert.ok(govtSchoolGirls.includes('Azim Premji Scholarship'));
  console.log('PASS Private govtSchool Karnataka filter:', govtSchoolGirls.length, 'matches');

  const farmer = runCheck('Farmer child welfare', {
    course: 'BE/BTech',
    gender: 'Male',
    income: 500000,
    category: 'General',
    state: 'Karnataka',
    schemeType: 'welfare',
    farmerChild: true
  });
  assert.deepEqual(farmer, ['Karnataka Mukhyamantri Raitha Vidya Nidhi']);
  console.log('PASS Farmer welfare filter:', farmer);

  // Browse/search checks
  assert.equal(browseSchemes({ type: 'private' }).length, 16);
  assert.equal(browseSchemes({ type: 'welfare' }).length, 6);
  assert.equal(browseSchemes({ type: 'government' }).length, 12);
  assert.ok(browseSchemes({ q: 'reliance' }).length === 1);
  assert.ok(browseSchemes({ state: 'Karnataka' }).length >= 7);
  console.log('PASS Browse directory filters');
} finally {
  closeDatabase();
}
