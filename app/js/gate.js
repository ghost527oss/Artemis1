/*
 * gate.js - the official GATE 2027 CS syllabus, mapped to where the plan studies each topic: PW lectures or a kept book chapter.
 *
 * Classic script. In the browser it sets window.A1.gate; in Node, require('./app/js/gate.js') returns the same object. No dependencies.
 *
 * Source: the official GATE 2027 syllabus PDFs published by the organizing institute (IIT Madras) at
 *   https://gate2027.iitm.ac.in/exam_papers_and_syllabus  ->  CS_GATE2027_Syllabus.pdf (Computer Science and Information Technology)
 *   and GA_GATE2027_Syllabus.pdf (General Aptitude). Topic wording follows the PDF; long lists are split at commas and full stops.
 *
 * Shape of A1.gate
 *   source, checkedOn
 *   Every Digital Logic, COA, Programming and DS, Algorithms, TOC, Compiler, OS, Database, Networks and Aptitude topic maps to the same-numbered
 *   topic of the PW lectures row for its subject ('pw-DL:1': books.js builds those rows from this file, so books.js needs gate.js loaded first).
 *   PW lecture content is paid and its list was not checked: only the topic wording (this official syllabus) is verified.
 *   Rosen entries use the 8th edition (McGraw-Hill 2019). The 8th edition has no semigroups, monoids or groups, so "Monoids, Groups" maps to
 *   Applied Discrete Structures ch 11 and 15 (books.js 'ads'); every other Rosen entry was checked against the section text (docs/09).
 *   sections: [{id, title, topics: [{id, area|null, title, map: [item id | topic id]}]}]
 *     map says where the topic is studied. Each entry is a chapter id from books.js ('rosen-9') or one topic of a chapter ('rosen-9:9.5').
 *     GATE progress is read from those rows (pace.gateTopics); it is never stored twice.
 */
(function (root) {
  'use strict';

  var gate = {
    source: 'https://gate2027.iitm.ac.in/exam_papers_and_syllabus',
    files: ['https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/CS_GATE2027_Syllabus.pdf', 'https://gate2027.iitm.ac.in/static/doc/GATE2027_Syllabus/GA_GATE2027_Syllabus.pdf'],
    checkedOn: '2026-12-20',
    // Version 6 migration only (store.js): where each chapter or section of a removed GATE book was mapped in the version 5 plan.
    // A ticked or finished one moves onto the official topics below when every removed-book entry of that topic is done.
    retired: {
      'mano-2': ['DL-1'],
      'mano-3': ['DL-1'],
      'mano-4': ['DL-2'],
      'mano-5': ['DL-2'],
      'mano-6': ['DL-2'],
      'mano-1': ['DL-3'],
      'coa-9': ['DL-3', 'CO-2'],
      'coa-2': ['CO-1'],
      'coa-5': ['CO-2', 'CO-3'],
      'coa-8': ['CO-4'],
      'mano-7': ['CO-4'],
      'coa-7': ['CO-5'],
      'ostep-36': ['CO-5', 'OS-4'],
      'coa-6': ['CO-6'],
      'clrs-4:4.1': ['PD-2'],
      'clrs-10': ['PD-3'],
      'clrs-12': ['PD-4'],
      'clrs-6': ['PD-4'],
      'clrs-22': ['PD-5', 'AL-4'],
      'clrs-2': ['AL-1'],
      'clrs-7': ['AL-1'],
      'clrs-8': ['AL-1'],
      'clrs-11': ['AL-1'],
      'clrs-3': ['AL-2'],
      'clrs-4': ['AL-3'],
      'clrs-15': ['AL-3'],
      'clrs-16': ['AL-3'],
      'clrs-23': ['AL-5'],
      'clrs-24': ['AL-6'],
      'sipser-1:1.1': ['TC-1'],
      'sipser-1:1.2': ['TC-1'],
      'sipser-1:1.3': ['TC-1'],
      'sipser-2:2.1': ['TC-2'],
      'sipser-2:2.2': ['TC-2'],
      'sipser-1:1.4': ['TC-3'],
      'sipser-2:2.3': ['TC-3'],
      'sipser-3': ['TC-4'],
      'sipser-4': ['TC-4'],
      'sipser-5': ['TC-4'],
      'aho-3': ['CD-1'],
      'aho-4': ['CD-2'],
      'aho-5': ['CD-3'],
      'aho-7': ['CD-4'],
      'aho-6': ['CD-5'],
      'aho-9': ['CD-6'],
      'ostep-4': ['OS-1'],
      'ostep-5': ['OS-1'],
      'ostep-6': ['OS-1'],
      'ostep-26': ['OS-1'],
      'ostep-27': ['OS-1'],
      'ostep-28': ['OS-2'],
      'ostep-30': ['OS-2'],
      'ostep-31': ['OS-2'],
      'ostep-32': ['OS-3'],
      'ostep-7': ['OS-4'],
      'ostep-8': ['OS-4'],
      'ostep-37': ['OS-4'],
      'ostep-13': ['OS-5'],
      'ostep-15': ['OS-5'],
      'ostep-16': ['OS-5'],
      'ostep-18': ['OS-5'],
      'ostep-19': ['OS-5'],
      'ostep-20': ['OS-5'],
      'ostep-21': ['OS-5'],
      'ostep-22': ['OS-5'],
      'ostep-40': ['OS-6'],
      'ostep-42': ['OS-6'],
      'ostep-39': ['OS-6'],
      'korth-6': ['DB-1'],
      'korth-2': ['DB-2'],
      'korth-3': ['DB-2'],
      'korth-27': ['DB-2'],
      'korth-4': ['DB-3'],
      'korth-7': ['DB-3'],
      'korth-13': ['DB-4'],
      'korth-14': ['DB-4'],
      'korth-17': ['DB-5'],
      'korth-18': ['DB-5'],
      'kurose-1:1.5': ['CN-1'],
      'kurose-1:1.3': ['CN-2'],
      'kurose-1:1.4': ['CN-2'],
      'kurose-6': ['CN-3'],
      'kurose-5': ['CN-4'],
      'kurose-4': ['CN-5'],
      'kurose-3': ['CN-6'],
      'kurose-2:2.7': ['CN-6'],
      'kurose-2:2.2': ['CN-7'],
      'kurose-2:2.4': ['CN-7']
    },
    sections: [
      { id: 'EM', title: 'Engineering Mathematics', topics: [
        { id: 'EM-1', area: 'Discrete Mathematics', title: 'Propositional and first order logic', map: ['rosen-1:1.1', 'rosen-1:1.3', 'rosen-1:1.4', 'rosen-1:1.5', 'rosen-1:1.6'] },
        { id: 'EM-2', area: 'Discrete Mathematics', title: 'Sets, relations, functions, partial orders and lattices', map: ['rosen-2:2.1', 'rosen-2:2.2', 'rosen-2:2.3', 'rosen-9:9.1', 'rosen-9:9.4', 'rosen-9:9.5', 'rosen-9:9.6'] },
        { id: 'EM-3', area: 'Discrete Mathematics', title: 'Monoids, Groups', map: ['ads-11:11.1', 'ads-11:11.2', 'ads-11:11.3', 'ads-11:11.5', 'ads-15:15.1', 'ads-15:15.2'] },
        { id: 'EM-4', area: 'Discrete Mathematics', title: 'Graphs: connectivity, matching, colouring', map: ['rosen-10:10.2', 'rosen-10:10.4', 'rosen-10:10.8', 'cph-20:20.3'] },
        { id: 'EM-5', area: 'Discrete Mathematics', title: 'Combinatorics: counting, recurrence relations, generating functions', map: ['rosen-6', 'rosen-8:8.1', 'rosen-8:8.2', 'rosen-8:8.4', 'rosen-8:8.5'] },
        { id: 'EM-6', area: 'Linear Algebra', title: 'Matrices, determinants, system of linear equations', map: ['strang-1', 'strang-2:2.2', 'strang-4'] },
        { id: 'EM-7', area: 'Linear Algebra', title: 'Eigenvalues and eigenvectors', map: ['strang-5:5.1', 'strang-5:5.2', 'o1806-u2'] },
        { id: 'EM-8', area: 'Linear Algebra', title: 'LU decomposition', map: ['strang-1:1.5', 'o1806-u1:5'] },
        { id: 'EM-9', area: 'Calculus', title: 'Limits, continuity and differentiability', map: ['o1801-u1'] },
        { id: 'EM-10', area: 'Calculus', title: 'Maxima and minima, Mean value theorem', map: ['o1801-u2'] },
        { id: 'EM-11', area: 'Calculus', title: 'Integration', map: ['o1801-u3', 'o1801-u4:1', 'o1801-u4:2'] },
        { id: 'EM-12', area: 'Probability and Statistics', title: 'Random variables', map: ['ross-4:4.1', 'ross-4:4.2', 'ross-5:5.1'] },
        { id: 'EM-13', area: 'Probability and Statistics', title: 'Uniform, normal, exponential, Poisson and binomial distributions', map: ['ross-4:4.6', 'ross-4:4.7', 'ross-5:5.3', 'ross-5:5.4', 'ross-5:5.5'] },
        { id: 'EM-14', area: 'Probability and Statistics', title: 'Mean, median, mode and standard deviation', map: ['ross-4:4.3', 'ross-4:4.5', 'ross-5:5.2'] },
        { id: 'EM-15', area: 'Probability and Statistics', title: 'Conditional probability and Bayes theorem', map: ['ross-3'] }
      ] },
      { id: 'DL', title: 'Digital Logic', topics: [
        { id: 'DL-1', area: null, title: 'Boolean algebra and minimization: algebraic technique, Karnaugh map, tabular method', map: ['pw-DL:1', 'rosen-12:12.4'] },
        { id: 'DL-2', area: null, title: 'Design of combinational and sequential circuits', map: ['pw-DL:2'] },
        { id: 'DL-3', area: null, title: 'Number representation and arithmetic (fixed and floating point)', map: ['pw-DL:3'] }
      ] },
      { id: 'CO', title: 'Computer Organization and Architecture', topics: [
        { id: 'CO-1', area: null, title: 'Instruction set and addressing modes', map: ['pw-CO:1'] },
        { id: 'CO-2', area: null, title: 'Design of arithmetic and logic unit (ALU)', map: ['pw-CO:2'] },
        { id: 'CO-3', area: null, title: 'Design of control unit: hardwired and microprogrammed', map: ['pw-CO:3'] },
        { id: 'CO-4', area: null, title: 'Memory interfacing and hierarchy: performance, cache memory mapping', map: ['pw-CO:4'] },
        { id: 'CO-5', area: null, title: 'I/O interface (interrupt and DMA)', map: ['pw-CO:5'] },
        { id: 'CO-6', area: null, title: 'Instruction pipelining, pipeline hazards', map: ['pw-CO:6'] }
      ] },
      { id: 'PD', title: 'Programming and Data Structures', topics: [
        { id: 'PD-1', area: null, title: 'Programming in C', map: ['pw-PD:1', 'learncpp-1', 'learncpp-4', 'learncpp-6', 'learncpp-7', 'learncpp-8', 'learncpp-12', 'gateoverflow-1'] },
        { id: 'PD-2', area: null, title: 'Recursion', map: ['pw-PD:2', 'rosen-5:5.3', 'rosen-5:5.4', 'cph-5'] },
        { id: 'PD-3', area: null, title: 'Arrays, stacks, queues, linked lists', map: ['pw-PD:3', 'cph-4:4.1'] },
        { id: 'PD-4', area: null, title: 'Trees, binary search trees, binary heaps', map: ['pw-PD:4', 'rosen-11:11.1', 'rosen-11:11.3'] },
        { id: 'PD-5', area: null, title: 'Graphs', map: ['pw-PD:5', 'cph-11', 'rosen-10:10.1', 'rosen-10:10.2', 'rosen-10:10.3'] }
      ] },
      { id: 'AL', title: 'Algorithms', topics: [
        { id: 'AL-1', area: null, title: 'Searching, sorting, hashing', map: ['pw-AL:1', 'cph-3'] },
        { id: 'AL-2', area: null, title: 'Asymptotic worst case time and space complexity', map: ['pw-AL:2', 'rosen-3:3.2', 'rosen-3:3.3', 'cph-2'] },
        { id: 'AL-3', area: null, title: 'Algorithm design techniques: greedy, dynamic programming and divide-and-conquer', map: ['pw-AL:3', 'rosen-8:8.3', 'cph-6', 'cph-7'] },
        { id: 'AL-4', area: null, title: 'Graph traversals', map: ['pw-AL:4', 'cph-12'] },
        { id: 'AL-5', area: null, title: 'Minimum spanning trees', map: ['pw-AL:5', 'cph-15'] },
        { id: 'AL-6', area: null, title: 'Shortest paths', map: ['pw-AL:6', 'cph-13'] }
      ] },
      { id: 'TC', title: 'Theory of Computation', topics: [
        { id: 'TC-1', area: null, title: 'Regular expressions and finite automata', map: ['pw-TC:1', 'rosen-13:13.3', 'rosen-13:13.4'] },
        { id: 'TC-2', area: null, title: 'Context-free grammars and push-down automata', map: ['pw-TC:2', 'rosen-13:13.1'] },
        { id: 'TC-3', area: null, title: 'Regular and context-free languages, pumping lemma', map: ['pw-TC:3'] },
        { id: 'TC-4', area: null, title: 'Turing machines and undecidability', map: ['pw-TC:4', 'rosen-13:13.5'] }
      ] },
      { id: 'CD', title: 'Compiler Design', topics: [
        { id: 'CD-1', area: null, title: 'Lexical analysis', map: ['pw-CD:1'] },
        { id: 'CD-2', area: null, title: 'Parsing', map: ['pw-CD:2'] },
        { id: 'CD-3', area: null, title: 'Syntax-directed translation', map: ['pw-CD:3'] },
        { id: 'CD-4', area: null, title: 'Runtime environments', map: ['pw-CD:4'] },
        { id: 'CD-5', area: null, title: 'Intermediate code generation', map: ['pw-CD:5'] },
        { id: 'CD-6', area: null, title: 'Local optimisation, Data flow analyses: constant propagation, liveness analysis, common sub expression elimination', map: ['pw-CD:6'] }
      ] },
      { id: 'OS', title: 'Operating System', topics: [
        { id: 'OS-1', area: null, title: 'System calls, processes, threads, inter-process communication', map: ['pw-OS:1'] },
        { id: 'OS-2', area: null, title: 'Concurrency and synchronization', map: ['pw-OS:2'] },
        { id: 'OS-3', area: null, title: 'Deadlock', map: ['pw-OS:3'] },
        { id: 'OS-4', area: null, title: 'CPU and I/O scheduling', map: ['pw-OS:4'] },
        { id: 'OS-5', area: null, title: 'Memory management and virtual memory', map: ['pw-OS:5'] },
        { id: 'OS-6', area: null, title: 'File systems', map: ['pw-OS:6'] }
      ] },
      { id: 'DB', title: 'Databases', topics: [
        { id: 'DB-1', area: null, title: 'ER-model', map: ['pw-DB:1'] },
        { id: 'DB-2', area: null, title: 'Relational model: relational algebra, tuple calculus, SQL', map: ['pw-DB:2'] },
        { id: 'DB-3', area: null, title: 'Integrity constraints, normal forms', map: ['pw-DB:3'] },
        { id: 'DB-4', area: null, title: 'File organization, indexing (e.g., B and B+ trees)', map: ['pw-DB:4'] },
        { id: 'DB-5', area: null, title: 'Transactions and concurrency control', map: ['pw-DB:5'] }
      ] },
      { id: 'CN', title: 'Computer Networks', topics: [
        { id: 'CN-1', area: null, title: 'Principles of Layering', map: ['pw-CN:1'] },
        { id: 'CN-2', area: null, title: 'Basics of switching (circuit, packet and virtual circuit) and performance metrics', map: ['pw-CN:2'] },
        { id: 'CN-3', area: null, title: 'Data link layer: error detection, Medium Access Control, Ethernet', map: ['pw-CN:3'] },
        { id: 'CN-4', area: null, title: 'Distance vector and link state routing', map: ['pw-CN:4'] },
        { id: 'CN-5', area: null, title: 'IPv4: Fragmentation, CIDR Notation, Network Address Translation', map: ['pw-CN:5'] },
        { id: 'CN-6', area: null, title: 'TCP: flow control and congestion control, socket API', map: ['pw-CN:6'] },
        { id: 'CN-7', area: null, title: 'DNS and HTTP', map: ['pw-CN:7'] }
      ] },
      { id: 'GA', title: 'General Aptitude', topics: [
        { id: 'GA-1', area: null, title: 'Verbal Aptitude: grammar, vocabulary, reading and comprehension, narrative sequencing', map: ['pw-GA:1', 'gateoverflow-12'] },
        { id: 'GA-2', area: null, title: 'Quantitative Aptitude: data interpretation, numerical computation and estimation', map: ['pw-GA:2', 'gateoverflow-12'] },
        { id: 'GA-3', area: null, title: 'Analytical Aptitude: logic, analogy, numerical relations and reasoning', map: ['pw-GA:3', 'gateoverflow-12'] },
        { id: 'GA-4', area: null, title: 'Spatial Aptitude: transformation of shapes, paper folding, cutting and patterns', map: ['pw-GA:4', 'gateoverflow-12'] }
      ] }
    ]
  };

  root.A1 = root.A1 || {};
  root.A1.gate = gate;
  if (typeof module !== 'undefined' && module.exports) module.exports = gate;
})(typeof window !== 'undefined' ? window : globalThis);
