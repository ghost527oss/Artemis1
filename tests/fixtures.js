'use strict';
// Reference exam windows used only by tests that check how the scheduler absorbs
// exam weeks (docs/01, reference scenario). The app ships with no exam windows.
module.exports = {
  EXAM_WINDOWS: [
    { start: '2027-03-08', end: '2027-03-17', label: 'Sem 2 mid-sems' },
    { start: '2027-05-10', end: '2027-06-02', label: 'Sem 2 end-sems' },
    { start: '2027-09-27', end: '2027-10-06', label: 'Sem 3 mid-sems' },
    { start: '2027-11-29', end: '2027-12-22', label: 'Sem 3 end-sems' },
    { start: '2028-03-06', end: '2028-03-15', label: 'Sem 4 mid-sems' },
    { start: '2028-05-08', end: '2028-05-31', label: 'Sem 4 end-sems' },
    { start: '2028-09-25', end: '2028-10-04', label: 'Sem 5 mid-sems' },
    { start: '2028-11-27', end: '2028-12-20', label: 'Sem 5 end-sems' }
  ]
};
