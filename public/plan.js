(function () {
  'use strict';

  const maxWindows = 24;
  const maxJobs = 50;
  const maxCsvBytes = 4096;
  const endOfDay = 23 * 60 + 59;
  const csvRow = /^([01][0-9]|2[0-3]):([0-5][0-9]),([01][0-9]|2[0-3]):([0-5][0-9])$/;
  const ticketId = /^T[1-9][0-9]*$/;
  const byLargest = (a, b) => b - a;

  function wholeNumber(value, minimum, maximum) {
    return Number.isInteger(value) && value >= minimum && value <= maximum;
  }

  function validateWindows(windows) {
    if (!Array.isArray(windows) || windows.length > maxWindows) {
      throw new Error('Use up to 24 openings.');
    }
    let previousEnd = 0;
    for (const [index, window] of windows.entries()) {
      if (!window || Array.isArray(window) || !wholeNumber(window.start, 0, endOfDay) ||
          !wholeNumber(window.end, 0, endOfDay) || window.start >= window.end) {
        throw new Error(`Opening ${index + 1} needs a start before its end on the same day.`);
      }
      if (window.start < previousEnd) {
        throw new Error(`Opening ${index + 1} must start at or after the previous opening ends.`);
      }
      previousEnd = window.end;
    }
  }

  function parse(input) {
    if (typeof input !== 'string') throw new Error('Enter openings as CSV text.');
    if (input.length > maxCsvBytes || new TextEncoder().encode(input).byteLength > maxCsvBytes) {
      throw new Error('Use a CSV of 4096 bytes or less.');
    }

    const lines = input.split(/\r?\n/);
    if (lines[lines.length - 1] === '') lines.pop();
    if (lines.shift() !== 'start,end') throw new Error('Start the CSV with start,end.');
    if (!lines.length || lines.length > maxWindows) throw new Error('Enter 1 to 24 openings.');

    const windows = lines.map((line, index) => {
      const match = csvRow.exec(line);
      if (!match) throw new Error(`Opening ${index + 1} needs two times in HH:MM,HH:MM format.`);
      const [, startHour, startMinute, endHour, endMinute] = match;
      return {
        start: Number(startHour) * 60 + Number(startMinute),
        end: Number(endHour) * 60 + Number(endMinute)
      };
    });
    validateWindows(windows);
    return windows;
  }

  function validateJobs(jobs) {
    if (!Array.isArray(jobs) || jobs.length > maxJobs) throw new Error('Use up to 50 ready jobs.');
    const seen = new Set();
    for (const job of jobs) {
      if (!job || Array.isArray(job) || typeof job.id !== 'string' || !ticketId.test(job.id)) {
        throw new Error('Use anonymous ticket IDs such as T2.');
      }
      if (seen.has(job.id)) throw new Error('Use a different ID for each ticket.');
      if (!wholeNumber(job.run, 1, 1440)) {
        throw new Error('Use 1 to 1440 whole run minutes for each ticket.');
      }
      seen.add(job.id);
    }
  }

  function fitsAll(jobs, capacities) {
    // Both lists descend by size. If a largest-first pair fails, no matching fits.
    return jobs.length <= capacities.length && jobs.every((job, index) => job.run <= capacities[index]);
  }

  function optimalAssignments(jobs, capacities) {
    const suffixCapacities = capacities.map((_, index) => capacities.slice(index).sort(byLargest));
    suffixCapacities.push([]);

    // Matchable job sets form a transversal matroid. Greedy inclusion in weight
    // order gives a maximum-cardinality set, then maximum total run time. Stable
    // ties favor the oldest jobs, as with successively smaller age bonuses.
    const chosen = [];
    for (const job of [...jobs].sort((a, b) => b.run - a.run)) {
      chosen.push(job);
      if (!fitsAll(chosen, suffixCapacities[0])) chosen.pop();
    }

    const waiting = new Set(chosen);
    return capacities.map((capacity, index) => {
      // Use the oldest job that leaves room for every remaining selected job.
      for (const job of jobs) {
        if (!waiting.has(job) || job.run > capacity) continue;
        const later = chosen.filter(candidate => candidate !== job && waiting.has(candidate));
        if (fitsAll(later, suffixCapacities[index + 1])) {
          waiting.delete(job);
          return job;
        }
      }
      return null;
    });
  }

  function summarize(windows, jobs, capacities, proposedAssignments) {
    const waiting = new Set(jobs);
    let count = 0;
    let minutes = 0;
    let bypasses = 0;
    const slots = windows.map(({start, end}, index) => {
      const feasible = jobs.filter(job => waiting.has(job) && job.run <= capacities[index]);
      const job = proposedAssignments ? proposedAssignments[index] : feasible[0];
      if (!job) return {start, end, id: null, run: 0, bypassed: []};

      const bypassed = feasible.slice(0, feasible.indexOf(job)).map(earlier => earlier.id);
      waiting.delete(job);
      count += 1;
      minutes += job.run;
      bypasses += bypassed.length;
      return {start, end, id: job.id, run: job.run, bypassed};
    });
    return {slots, count, minutes, bypasses};
  }

  function compare(windows, jobs, setup, clean) {
    validateWindows(windows);
    validateJobs(jobs);
    if (!wholeNumber(setup, 0, 120) || !wholeNumber(clean, 0, 120)) {
      throw new Error('Use 0 to 120 whole minutes for setup and cleanup.');
    }
    const capacities = windows.map(({start, end}) => end - start - setup - clean);
    return {
      baseline: summarize(windows, jobs, capacities),
      optimal: summarize(windows, jobs, capacities, optimalAssignments(jobs, capacities))
    };
  }

  globalThis.BenchPlan = {parse, compare};
}());
