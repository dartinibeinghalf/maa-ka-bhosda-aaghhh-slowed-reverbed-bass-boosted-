import React from 'react';
import { Search, X } from 'lucide-react';
import type { Branch, Course, FacultyMapping } from '../shared/types.ts';

export interface AcademicFilterState {
  branchId: string;
  courseCode: string;
  syllabusUnit: string;
  examModule: string;
  facultyName: string;
  q: string;
}

interface FilterToolbarProps {
  filters: AcademicFilterState;
  onChange: (next: AcademicFilterState) => void;
  branches: Branch[];
  courses: Course[];
  facultyMappings: FacultyMapping[];
  userBranchId: string;
}

export function FilterToolbar({
  filters,
  onChange,
  branches,
  courses,
  facultyMappings,
  userBranchId,
}: FilterToolbarProps) {
  const scopedCourses = courses.filter(
    (c) => filters.branchId === 'ALL' || c.branchId === filters.branchId,
  );

  const selectedCourse = courses.find((c) => c.code === filters.courseCode);
  const availableUnits = selectedCourse
    ? selectedCourse.units
    : Array.from(new Set(scopedCourses.flatMap((c) => c.units)));

  const availableModules = selectedCourse
    ? selectedCourse.examModules
    : Array.from(new Set(scopedCourses.flatMap((c) => c.examModules)));

  const availableFaculty = facultyMappings.filter((f) => {
    if (filters.branchId !== 'ALL' && f.branchId !== filters.branchId) return false;
    if (filters.courseCode && !f.courseCodes.includes(filters.courseCode)) return false;
    return true;
  });

  const activeFacultyNote = facultyMappings.find((f) => f.name === filters.facultyName);

  function resetAll() {
    onChange({
      branchId: userBranchId,
      courseCode: '',
      syllabusUnit: '',
      examModule: '',
      facultyName: '',
      q: '',
    });
  }

  return (
    <section
      aria-label="Academic course and faculty filters"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...filters,
                  branchId: userBranchId,
                  courseCode: '',
                  syllabusUnit: '',
                  facultyName: '',
                })
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filters.branchId === userBranchId
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              My Branch ({branches.find((b) => b.id === userBranchId)?.code ?? userBranchId.toUpperCase()})
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...filters,
                  branchId: 'ALL',
                  courseCode: '',
                  syllabusUnit: '',
                  facultyName: '',
                })
              }
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filters.branchId === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Branches
            </button>
          </div>

          <select
            aria-label="Switch branch"
            value={filters.branchId}
            onChange={(e) =>
              onChange({
                ...filters,
                branchId: e.target.value,
                courseCode: '',
                syllabusUnit: '',
                facultyName: '',
              })
            }
            className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="ALL">All Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[220px] max-w-md">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search topics, course codes, or faculty"
              value={filters.q}
              onChange={(e) => onChange({ ...filters, q: e.target.value })}
              placeholder="Search topic, code, or professor..."
              className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          {(filters.courseCode ||
            filters.syllabusUnit ||
            filters.examModule ||
            filters.facultyName ||
            filters.q) && (
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label htmlFor="filter-course" className="block text-xs font-medium text-slate-600 mb-1">
            Course Code
          </label>
          <select
            id="filter-course"
            value={filters.courseCode}
            onChange={(e) =>
              onChange({
                ...filters,
                courseCode: e.target.value,
                syllabusUnit: '',
                examModule: '',
              })
            }
            className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Courses</option>
            {scopedCourses.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-unit" className="block text-xs font-medium text-slate-600 mb-1">
            Syllabus Unit
          </label>
          <select
            id="filter-unit"
            value={filters.syllabusUnit}
            onChange={(e) => onChange({ ...filters, syllabusUnit: e.target.value })}
            className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Units</option>
            {availableUnits.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-module" className="block text-xs font-medium text-slate-600 mb-1">
            Exam Module
          </label>
          <select
            id="filter-module"
            value={filters.examModule}
            onChange={(e) => onChange({ ...filters, examModule: e.target.value })}
            className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Exam Modules</option>
            {availableModules.map((mod) => (
              <option key={mod} value={mod}>
                {mod}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-faculty" className="block text-xs font-medium text-slate-600 mb-1">
            Faculty Name
          </label>
          <select
            id="filter-faculty"
            value={filters.facultyName}
            onChange={(e) => onChange({ ...filters, facultyName: e.target.value })}
            className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">All Faculty</option>
            {availableFaculty.map((f) => (
              <option key={f.id} value={f.name}>
                {f.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {activeFacultyNote && (
        <div className="pt-2 border-t border-slate-100 text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
          <span>
            <strong className="text-slate-800">{activeFacultyNote.name} Exam Pattern:</strong>{' '}
            {activeFacultyNote.examPattern}
          </span>
          <span>
            <strong className="text-slate-800">Grading Nuance:</strong>{' '}
            {activeFacultyNote.gradingNuance}
          </span>
        </div>
      )}
    </section>
  );
}
