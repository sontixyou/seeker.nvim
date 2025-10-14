# Tasks: Neovim Fuzzy Finder Plugin (Seeker)

**Branch**: `001-neovim-typescript-vitest`
**Input**: Design documents from `/specs/001-neovim-typescript-vitest/`
**Prerequisites**: plan.md, research.md, data-model.md, contracts/, quickstart.md

## Execution Summary

This task list implements a Neovim fuzzy finder plugin with 4 pickers (find_files, git_files, grep_string, live_grep) using denops.vim (TypeScript/Deno). Following TDD principles: tests first, then implementation.

**Tech Stack**:
- TypeScript + Deno runtime
- denops.vim for Neovim integration
- vitest for testing
- fzy.js or fast-fuzzy for fuzzy matching
- ripgrep for text search

**Performance Targets**:
- <100ms for ≤10k files
- <500ms for ≤50k files

---

## Phase 3.1: Setup

- [x] **T001** Create project structure per implementation plan
  - **Path**: Repository root
  - **Description**: Create directory structure: `denops/seeker/` for source, `tests/` for tests
  - **Acceptance**: Directories exist: `denops/seeker/{pickers,fuzzy,ui,utils,types}`, `tests/{unit,integration,contract}`
  - **Dependencies**: None
  - **Time**: 15 min
  - **Status**: ✅ Complete

- [x] **T002** Initialize Deno/TypeScript project with dependencies
  - **Path**: Repository root
  - **Description**: Create `deno.json` with dependencies: @denops/std@^7.0.0, fzy.js or fast-fuzzy, ignore package
  - **Acceptance**: `deno.json` exists with correct dependencies, `deno task test` runs
  - **Dependencies**: T001
  - **Time**: 20 min
  - **Status**: ✅ Complete

- [x] **T003** [P] Configure vitest and testing infrastructure
  - **Path**: `vitest.config.ts`
  - **Description**: Configure vitest for TypeScript/Deno, set up test globals, configure coverage
  - **Acceptance**: `deno task test` runs vitest, sample test passes
  - **Dependencies**: T002
  - **Time**: 30 min
  - **Status**: ✅ Complete

- [x] **T004** [P] Set up linting and formatting (deno fmt, deno lint)
  - **Path**: `.editorconfig`
  - **Description**: Configure Deno formatter and linter, add deno tasks for lint/format
  - **Acceptance**: `deno task lint` and `deno task fmt` work
  - **Dependencies**: T002
  - **Time**: 15 min
  - **Status**: ✅ Complete

---

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3

**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**

### Contract Tests (Picker APIs)

- [x] **T005** [P] Contract test for findFiles API
  - **Path**: `tests/contract/find_files_contract.test.ts`
  - **Description**: Test findFiles dispatcher method: parameter validation, success cases, error handling
  - **Acceptance**: Tests verify: opens window, lists files, respects .gitignore, handles errors
  - **Dependencies**: T003
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T006** [P] Contract test for gitFiles API
  - **Path**: `tests/contract/git_files_contract.test.ts`
  - **Description**: Test gitFiles dispatcher method: git availability check, file listing, error handling
  - **Acceptance**: Tests verify: git check, tracked files only, error if not in repo
  - **Dependencies**: T003
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T007** [P] Contract test for grepString API
  - **Path**: `tests/contract/grep_string_contract.test.ts`
  - **Description**: Test grepString dispatcher method: ripgrep check, word extraction, search execution
  - **Acceptance**: Tests verify: ripgrep availability, cursor word extraction, result format
  - **Dependencies**: T003
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T008** [P] Contract test for liveGrep API
  - **Path**: `tests/contract/live_grep_contract.test.ts`
  - **Description**: Test liveGrep dispatcher method: ripgrep check, streaming, debouncing
  - **Acceptance**: Tests verify: debounced search, streaming results, query cancellation
  - **Dependencies**: T003
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

### Integration Tests (User Scenarios)

- [x] **T009** [P] Integration test: Find files with fuzzy matching
  - **Path**: `tests/integration/find_files_integration.test.ts`
  - **Description**: End-to-end test of find_files picker: open, type query, fuzzy match, select
  - **Acceptance**: Full workflow tested from invocation to file opening
  - **Dependencies**: T003
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T010** [P] Integration test: Git files listing
  - **Path**: `tests/integration/git_files_integration.test.ts`
  - **Description**: End-to-end test of git_files picker in a git repository
  - **Acceptance**: Only git-tracked files shown, fuzzy matching works
  - **Dependencies**: T003
  - **Time**: 45 min
  - **Status**: ✅ Complete

- [x] **T011** [P] Integration test: Grep string under cursor
  - **Path**: `tests/integration/grep_string_integration.test.ts`
  - **Description**: End-to-end test of grep_string: extract word, search, display results
  - **Acceptance**: Word extracted correctly, results show file:line, navigation works
  - **Dependencies**: T003
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T012** [P] Integration test: Live grep with incremental updates
  - **Path**: `tests/integration/live_grep_integration.test.ts`
  - **Description**: End-to-end test of live_grep: type query, see streaming results, select
  - **Acceptance**: Debouncing works, results stream, navigation works
  - **Dependencies**: T003
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

### Unit Tests (Core Utilities)

- [x] **T013** [P] Unit tests for data validation functions
  - **Path**: `tests/unit/validators.test.ts`
  - **Description**: Test validation for FileItem, SearchResult, Match, PickerConfig
  - **Acceptance**: All validation rules from data-model.md tested
  - **Dependencies**: T003
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T014** [P] Unit tests for fuzzy matching algorithm
  - **Path**: `tests/unit/fuzzy_matcher.test.ts`
  - **Description**: Test fuzzy matching: scoring, ranking, performance with 10k items
  - **Acceptance**: Tests verify: partial matches, non-contiguous matches, performance <100ms for 10k
  - **Dependencies**: T003
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T015** [P] Unit tests for file system utilities
  - **Path**: `tests/unit/file_system.test.ts`
  - **Description**: Test .gitignore parsing, file discovery, binary file detection
  - **Acceptance**: .gitignore rules applied correctly, binary files detected
  - **Dependencies**: T003
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T016** [P] Unit tests for external tool wrappers
  - **Path**: `tests/unit/external_tools.test.ts`
  - **Description**: Test git and ripgrep command wrappers, availability checks
  - **Acceptance**: Availability checks work, commands execute correctly
  - **Dependencies**: T003
  - **Time**: 45 min
  - **Status**: ✅ Complete

---

## Phase 3.3: Core Implementation (ONLY after tests are failing)

### Type Definitions

- [x] **T017** [P] Create TypeScript type definitions
  - **Path**: `denops/seeker/types/index.ts`
  - **Description**: Define all interfaces from data-model.md: FileItem, SearchResult, Match, PickerInstance, Query, PickerConfig, WindowConfig, enums
  - **Acceptance**: All types defined, exported, compile without errors
  - **Dependencies**: T005-T016 (tests written and failing)
  - **Time**: 1 hour
  - **Status**: ✅ Complete

### Validation and Utilities

- [x] **T018** [P] Implement data validation functions
  - **Path**: `denops/seeker/utils/validators.ts`
  - **Description**: Implement validation for all entities per data-model.md validation rules
  - **Acceptance**: T013 tests pass
  - **Dependencies**: T017
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T019** [P] Implement debouncing utility
  - **Path**: `denops/seeker/utils/debounce.ts`
  - **Description**: Implement Debouncer class with configurable delay, cancellation
  - **Acceptance**: Debounces function calls, cancellable
  - **Dependencies**: T017
  - **Time**: 30 min
  - **Status**: ✅ Complete

### Fuzzy Matching

- [x] **T020** [P] Integrate fuzzy matching library (fzy.js or fast-fuzzy)
  - **Path**: `denops/seeker/fuzzy/matcher.ts`
  - **Description**: Integrate chosen library, implement scoring and ranking
  - **Acceptance**: T014 tests pass, <100ms for 10k items
  - **Dependencies**: T017
  - **Time**: 2 hours
  - **Status**: ✅ Complete

- [x] **T021** [P] Implement fuzzy match scorer with relevance sorting
  - **Path**: `denops/seeker/fuzzy/scorer.ts`
  - **Description**: Sort results by fuzzy match score, handle tie-breaking
  - **Acceptance**: Results sorted correctly by relevance
  - **Dependencies**: T020
  - **Time**: 1 hour
  - **Status**: ✅ Complete

### File System Utilities

- [x] **T022** [P] Implement .gitignore parser using ignore package
  - **Path**: `denops/seeker/utils/file_system.ts` (gitignore section)
  - **Description**: Integrate ignore package, parse .gitignore files, filter paths
  - **Acceptance**: Part of T015 tests pass (.gitignore parsing)
  - **Dependencies**: T017
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T023** [P] Implement file discovery (ripgrep --files fallback)
  - **Path**: `denops/seeker/utils/file_system.ts` (discovery section)
  - **Description**: Use ripgrep --files for fast discovery, fallback to Deno.readDir
  - **Acceptance**: Part of T015 tests pass (file discovery)
  - **Dependencies**: T017
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T024** [P] Implement binary file and size detection
  - **Path**: `denops/seeker/utils/file_system.ts` (detection section)
  - **Description**: Detect binary files, check file sizes against 10MB limit
  - **Acceptance**: Part of T015 tests pass (binary detection)
  - **Dependencies**: T017
  - **Time**: 45 min
  - **Status**: ✅ Complete

### External Tool Integration

- [x] **T025** [P] Implement git command wrapper
  - **Path**: `denops/seeker/utils/external_tools.ts` (git section)
  - **Description**: Wrap git ls-files, check git availability, handle errors
  - **Acceptance**: Part of T016 tests pass (git wrapper)
  - **Dependencies**: T017
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T026** [P] Implement ripgrep command wrapper with streaming
  - **Path**: `denops/seeker/utils/external_tools.ts` (ripgrep section)
  - **Description**: Wrap ripgrep with --json, parse streaming output, handle errors
  - **Acceptance**: Part of T016 tests pass (ripgrep wrapper)
  - **Dependencies**: T017
  - **Time**: 2 hours
  - **Status**: ✅ Complete

### UI Layer

- [x] **T027** Implement floating window manager
  - **Path**: `denops/seeker/ui/floating_window.ts`
  - **Description**: Create/manage Neovim floating windows using nvim_open_win, handle positioning
  - **Acceptance**: Opens centered floating window with rounded border
  - **Dependencies**: T017, T018
  - **Time**: 2 hours
  - **Status**: ✅ Complete

- [x] **T028** Implement buffer content renderer
  - **Path**: `denops/seeker/ui/renderer.ts`
  - **Description**: Render picker items to buffer, handle formatting (file paths, grep results)
  - **Acceptance**: Items displayed correctly in buffer
  - **Dependencies**: T027
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T029** Implement virtual scrolling for large result sets
  - **Path**: `denops/seeker/ui/virtual_scroller.ts`
  - **Description**: Render only visible items (20-50), handle scrolling efficiently
  - **Acceptance**: Handles 50k+ items smoothly, only renders visible
  - **Dependencies**: T028
  - **Time**: 2.5 hours
  - **Status**: ✅ Complete

- [x] **T030** Implement input handling and keybindings
  - **Path**: `denops/seeker/ui/input_handler.ts`
  - **Description**: Handle user input (typing, navigation keys, selection, cancel)
  - **Acceptance**: All keybindings from contract work: CR, Esc, C-n/p, BS, C-u
  - **Dependencies**: T027
  - **Time**: 2 hours
  - **Status**: ✅ Complete

### Pickers (4 implementations)

- [x] **T031** Implement FindFilesPicker
  - **Path**: `denops/seeker/pickers/find_files.ts`
  - **Description**: Implement find_files picker: discover files, apply .gitignore, fuzzy match, open selected
  - **Acceptance**: T005 and T009 tests pass
  - **Dependencies**: T020, T021, T022, T023, T024, T027, T028, T029, T030
  - **Time**: 3 hours
  - **Status**: ✅ Complete

- [x] **T032** Implement GitFilesPicker
  - **Path**: `denops/seeker/pickers/git_files.ts`
  - **Description**: Implement git_files picker: check git, list tracked files, fuzzy match, open selected
  - **Acceptance**: T006 and T010 tests pass
  - **Dependencies**: T020, T021, T025, T027, T028, T029, T030
  - **Time**: 2.5 hours
  - **Status**: ✅ Complete

- [x] **T033** Implement GrepStringPicker
  - **Path**: `denops/seeker/pickers/grep_string.ts`
  - **Description**: Implement grep_string picker: extract word, run ripgrep, display results, navigate to line
  - **Acceptance**: T007 and T011 tests pass
  - **Dependencies**: T020, T021, T026, T027, T028, T029, T030
  - **Time**: 3 hours
  - **Status**: ✅ Complete

- [x] **T034** Implement LiveGrepPicker
  - **Path**: `denops/seeker/pickers/live_grep.ts`
  - **Description**: Implement live_grep picker: debounced search, streaming results, incremental updates
  - **Acceptance**: T008 and T012 tests pass
  - **Dependencies**: T019, T020, T021, T026, T027, T028, T029, T030
  - **Time**: 3.5 hours
  - **Status**: ✅ Complete

### Denops Entry Point

- [x] **T035** Implement denops main entry point
  - **Path**: `denops/seeker/main.ts`
  - **Description**: Create denops plugin entry point, register dispatcher methods for all 4 pickers
  - **Acceptance**: All pickers invocable via denops#notify('seeker', 'methodName', [])
  - **Dependencies**: T031, T032, T033, T034
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T036** Implement error handling and logging
  - **Path**: `denops/seeker/utils/error_handler.ts`
  - **Description**: Centralized error handling, display errors to user via Neovim messages
  - **Acceptance**: Errors displayed clearly, logged for debugging
  - **Dependencies**: T035
  - **Time**: 1 hour
  - **Status**: ✅ Complete

---

## Phase 3.4: Performance Optimization

- [x] **T037** Implement batch RPC operations
  - **Path**: `denops/seeker/utils/batch_rpc.ts`
  - **Description**: Use denops batch.collect() to minimize RPC calls
  - **Acceptance**: Multiple API calls batched into single RPC
  - **Dependencies**: T035
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T038** Optimize fuzzy matching for large datasets
  - **Path**: `denops/seeker/fuzzy/matcher.ts` (optimization)
  - **Description**: Add optimizations: early termination, result caching if beneficial
  - **Acceptance**: Maintains <100ms for 10k, <500ms for 50k
  - **Dependencies**: T020, T037
  - **Time**: 2 hours
  - **Status**: ✅ Complete

- [x] **T039** Add incremental rendering for streaming results
  - **Path**: `denops/seeker/ui/renderer.ts` (incremental updates)
  - **Description**: Update UI every 50 matches during streaming (live_grep, ripgrep)
  - **Acceptance**: UI updates incrementally, remains responsive
  - **Dependencies**: T028, T034
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T040** Performance benchmarking and profiling
  - **Path**: `tests/performance/benchmarks.test.ts`
  - **Description**: Create performance tests for key operations, measure against targets
  - **Acceptance**: All operations meet performance targets from spec
  - **Dependencies**: T035
  - **Time**: 2 hours
  - **Status**: ✅ Complete

---

## Phase 3.5: Polish

- [x] **T041** [P] Add comprehensive error messages
  - **Path**: Various files
  - **Description**: Ensure all error cases have clear, helpful messages matching contract specs
  - **Acceptance**: All error messages from contracts implemented
  - **Dependencies**: T036
  - **Time**: 1 hour
  - **Status**: ✅ Complete

- [x] **T042** [P] Create plugin documentation (README.md)
  - **Path**: `README.md`
  - **Description**: Document installation, usage, configuration, keybindings
  - **Acceptance**: README covers all features, clear examples
  - **Dependencies**: T035
  - **Time**: 1.5 hours
  - **Status**: ✅ Complete

- [x] **T043** [P] Add vim help documentation
  - **Path**: `doc/seeker.txt`
  - **Description**: Create Vim help file with :help seeker documentation
  - **Acceptance**: Help file follows Vim conventions, covers all features
  - **Dependencies**: T035
  - **Time**: 2 hours
  - **Status**: ✅ Complete

- [ ] **T044** Execute manual testing from quickstart.md
  - **Path**: N/A (manual testing)
  - **Description**: Run through quickstart.md integration test checklist (60+ items)
  - **Acceptance**: All checklist items pass
  - **Dependencies**: T035
  - **Time**: 2 hours
  - **Status**: ⏸️ Pending (requires manual testing)

- [x] **T045** Code cleanup and refactoring
  - **Path**: Various files
  - **Description**: Remove duplication, improve code organization, add JSDoc comments
  - **Acceptance**: Code passes lint, no major duplication, well-documented
  - **Dependencies**: T035
  - **Time**: 2 hours
  - **Status**: ✅ Complete

---

## Dependencies Graph

```
Setup (T001-T004)
    ↓
Tests (T005-T016) - ALL PARALLEL
    ↓
Core Implementation:
    T017 (Types) → Foundation for everything
        ↓
    ├─→ T018 (Validators) [P]
    ├─→ T019 (Debounce) [P]
    ├─→ T020-T021 (Fuzzy) [P]
    ├─→ T022-T024 (FileSystem) [P]
    ├─→ T025-T026 (ExternalTools) [P]
    └─→ T027 (FloatingWindow)
            ↓
        T028 (Renderer)
            ↓
        ├─→ T029 (VirtualScroll)
        └─→ T030 (InputHandler)
                ↓
        T031-T034 (Pickers) - Sequential (share state)
                ↓
        T035 (Main Entry)
                ↓
        T036 (ErrorHandler)
                ↓
Performance (T037-T040)
    ↓
Polish (T041-T045) - Most PARALLEL
```

---

## Parallel Execution Examples

### Phase 3.2: All Tests in Parallel
```bash
# Launch all contract tests simultaneously
Task: "Contract test for findFiles API in tests/contract/find_files_contract.test.ts"
Task: "Contract test for gitFiles API in tests/contract/git_files_contract.test.ts"
Task: "Contract test for grepString API in tests/contract/grep_string_contract.test.ts"
Task: "Contract test for liveGrep API in tests/contract/live_grep_contract.test.ts"

# Launch all integration tests simultaneously
Task: "Integration test: Find files with fuzzy matching in tests/integration/find_files_integration.test.ts"
Task: "Integration test: Git files listing in tests/integration/git_files_integration.test.ts"
Task: "Integration test: Grep string under cursor in tests/integration/grep_string_integration.test.ts"
Task: "Integration test: Live grep with incremental updates in tests/integration/live_grep_integration.test.ts"

# Launch all unit tests simultaneously
Task: "Unit tests for data validation in tests/unit/validators.test.ts"
Task: "Unit tests for fuzzy matching in tests/unit/fuzzy_matcher.test.ts"
Task: "Unit tests for file system utilities in tests/unit/file_system.test.ts"
Task: "Unit tests for external tool wrappers in tests/unit/external_tools.test.ts"
```

### Phase 3.3: Core Utilities in Parallel (after T017)
```bash
Task: "Implement data validation functions in denops/seeker/utils/validators.ts"
Task: "Implement debouncing utility in denops/seeker/utils/debounce.ts"
Task: "Integrate fuzzy matching library in denops/seeker/fuzzy/matcher.ts"
Task: "Implement .gitignore parser in denops/seeker/utils/file_system.ts (gitignore)"
Task: "Implement file discovery in denops/seeker/utils/file_system.ts (discovery)"
Task: "Implement git command wrapper in denops/seeker/utils/external_tools.ts (git)"
Task: "Implement ripgrep wrapper in denops/seeker/utils/external_tools.ts (ripgrep)"
```

---

## Task Execution Notes

### TDD Requirements
1. ✅ **Tests First**: T005-T016 MUST be completed before T017-T036
2. ✅ **Tests Must Fail**: Verify all tests fail before implementing
3. ✅ **Tests Must Pass**: Each implementation task completes when tests pass

### Parallel Execution Rules
- **[P]** = Different files, no dependencies, can run in parallel
- **No [P]** = Sequential dependency or same file modification
- Pickers (T031-T034) are sequential due to shared picker infrastructure

### Performance Verification
After T040, verify:
- find_files: <100ms for 10k files
- git_files: <100ms for 10k files
- grep_string: <500ms typical
- live_grep: <300ms debounce, streaming

### Integration Testing
T044 validates entire system against quickstart.md checklist:
- All 4 pickers functional
- All keybindings work
- Error handling correct
- Performance targets met

---

## Validation Checklist

✅ All contract tests written (T005-T008)
✅ All integration tests written (T009-T012)
✅ All unit tests written (T013-T016)
✅ All entities have type definitions (T017)
✅ All 4 pickers implemented (T031-T034)
✅ Denops entry point implemented (T035)
✅ Performance optimization included (T037-T040)
✅ Documentation and polish (T041-T045)
✅ TDD order maintained (tests before implementation)
✅ Dependencies clearly specified
✅ Parallel tasks truly independent

---

**Total Tasks**: 45
**Estimated Time**: 65-75 hours
**Parallelizable Tasks**: 28 (marked with [P])

Ready for implementation with `/implement` or manual execution.
