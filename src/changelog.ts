import { message, type LocalizedText } from './i18n/message';

export interface ChangelogEntry {
  version: string;
  date: string;
  title: LocalizedText;
  revision?: string;
  changes: LocalizedText[];
}

export const previewChanges = [
  message('changelog.preview.press'),
  message('changelog.preview.drones'),
  message('changelog.preview.fleet'),
  message('changelog.preview.computing'),
  message('changelog.preview.companies'),
  message('changelog.preview.settings'),
  message('changelog.preview.recovery'),
];

// Tagged versions keep their public names. The two untagged web releases
// point at the commits that introduced each version. Resolve the preceding
// revision before filtering the list, even if the player searches by date.
export function releaseSource(entry: ChangelogEntry, previous?: ChangelogEntry) {
  const ref = (release: ChangelogEntry) => release.revision ?? 'v' + release.version;
  const path = previous ? 'compare/' + ref(previous) + '...' + ref(entry) : 'tree/' + ref(entry);
  return 'https://github.com/vrrdnt/paperclips/' + path;
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '2.3.23',
    date: '2026-09-19',
    title: message("changelog.2.3.23.title"),
    revision: 'b781b648e3fa5a8bd9b9d2c7a4cb5f42ec5d1fa6',
    changes: [
      message("changelog.2.3.23.unlockAutonomousRoutinesInEarlyComputingForUp"),
      message("changelog.2.3.23.existingAutomationContinuesAtNormalRatesWithThe"),
      message("changelog.2.3.23.returningAddsALogReportOfActualClips"),
      message("changelog.2.3.23.longReturnsAreProcessedInShortBatchesTo"),
    ],
  },
  {
    version: '2.3.22',
    date: '2026-09-13',
    title: message("changelog.2.3.22.title"),
    revision: '53bf8391089a7427b1985dd2614121bfbb8a913c',
    changes: [
      message("changelog.2.3.22.phonesShowUnlockedSectionsAsTabsTabletsUse"),
      message("changelog.2.3.22.theLogShowsTheLatestThreeEntriesWith"),
      message("changelog.2.3.22.logImportExportArtifactAndChangelogDialogsSupport"),
      message("changelog.2.3.22.theGameContinuesAtNormalSpeedWhileVisible"),
      message("changelog.2.3.22.returningResumesYourSavedProgressImmediatelyOldSaves"),
      message("changelog.2.3.22.removedTheCatchUpOverlayAndAddedA"),
    ],
  },
  {
    version: '2.3.21',
    date: '2026-06-23',
    title: message("changelog.2.3.21.title"),
    changes: [
      message("changelog.2.3.21.reworkedTheQuantumWaveformIntoAContinuousParticle"),
    ],
  },
  {
    version: '2.3.20',
    date: '2026-06-20',
    title: message("changelog.2.3.20.title"),
    changes: [
      message("changelog.2.3.20.addedSubtleIdleStateNotesForSpaceFactories"),
    ],
  },
  {
    version: '2.3.19',
    date: '2026-06-18',
    title: message("changelog.2.3.19.title"),
    changes: [
      message("changelog.2.3.19.madeTheArtifactMapRouteGuideMuchFainter"),
    ],
  },
  {
    version: '2.3.18',
    date: '2026-06-18',
    title: message("changelog.2.3.18.title"),
    changes: [
      message("changelog.2.3.18.reworkedTheArtifactMapGuideIntoASubtle"),
    ],
  },
  {
    version: '2.3.17',
    date: '2026-06-18',
    title: message("changelog.2.3.17.title"),
    changes: [
      message("changelog.2.3.17.hidTheAverageClipsSoldPerSecondReadout"),
      message("changelog.2.3.17.normalizedDisplayedMatterAndWireRatesAfterAccelerated"),
      message("changelog.2.3.17.addedASubtleArtifactMapRouteGuideThat"),
    ],
  },
  {
    version: '2.3.16',
    date: '2026-06-11',
    title: message("changelog.2.3.16.title"),
    changes: [
      message("changelog.2.3.16.changedTheUniverseExplorationProgressFillAndMarker"),
    ],
  },
  {
    version: '2.3.15',
    date: '2026-06-11',
    title: message("changelog.2.3.15.title"),
    changes: [
      message("changelog.2.3.15.addedAHighVolumeComputingAllocatorThatAppears"),
      message("changelog.2.3.15.batchProcessorAndMemoryAllocationNowSpendsOne"),
    ],
  },
  {
    version: '2.3.14',
    date: '2026-06-11',
    title: message("changelog.2.3.14.title"),
    changes: [
      message("changelog.2.3.14.addedAnAcceleratedSpaceStageIdleCatchUp"),
      message("changelog.2.3.14.strategicModelingPayoutsAreCollectedDuringCatchUp"),
    ],
  },
  {
    version: '2.3.13',
    date: '2026-06-10',
    title: message("changelog.2.3.13.title"),
    changes: [
      message("changelog.2.3.13.flippedTheUniverseExplorationTimelineSoProbeProgress"),
    ],
  },
  {
    version: '2.3.12',
    date: '2026-06-10',
    title: message("changelog.2.3.12.title"),
    changes: [
      message("changelog.2.3.12.matchedSolarFarmAndBatteryAssemblyControlsTo"),
    ],
  },
  {
    version: '2.3.11',
    date: '2026-06-10',
    title: message("changelog.2.3.11.title"),
    changes: [
      message("changelog.2.3.11.renamedTheLaterStagePaperclipsSectionClipsLabel"),
    ],
  },
  {
    version: '2.3.10',
    date: '2026-06-10',
    title: message("changelog.2.3.10.title"),
    changes: [
      message("changelog.2.3.10.replacedThePublicDemandReadoutWithAverageClips"),
    ],
  },
  {
    version: '2.3.9',
    date: '2026-06-10',
    title: message("changelog.2.3.9.title"),
    changes: [
      message("changelog.2.3.9.appliedProcessorPerformanceArtifactEffectsToCreativityGeneration"),
    ],
  },
  {
    version: '2.3.8',
    date: '2026-06-10',
    title: message("changelog.2.3.8.title"),
    changes: [
      message("changelog.2.3.8.replacedProjectRevealBorderFlashingWithRightEdge"),
    ],
  },
  {
    version: '2.3.7',
    date: '2026-06-10',
    title: message("changelog.2.3.7.title"),
    changes: [
      message("changelog.2.3.7.simplifiedTheMobileHeaderIntoAReadableClip"),
    ],
  },
  {
    version: '2.3.6',
    date: '2026-06-10',
    title: message("changelog.2.3.6.title"),
    changes: [
      message("changelog.2.3.6.madeIdleCatchUpAdaptiveSuppressedInternalAutosaves"),
    ],
  },
  {
    version: '2.3.5',
    date: '2026-06-10',
    title: message("changelog.2.3.5.title"),
    changes: [
      message("changelog.2.3.5.restyledTheUniverseExplorationBarAsACompact"),
    ],
  },
  {
    version: '2.3.4',
    date: '2026-06-10',
    title: message("changelog.2.3.4.title"),
    changes: [
      message("changelog.2.3.4.movedTheHonorValueIntoTheProbeDesign"),
    ],
  },
  {
    version: '2.3.3',
    date: '2026-06-10',
    title: message("changelog.2.3.3.title"),
    changes: [
      message("changelog.2.3.3.keptCombatPaneProbeAndDrifterCountsAligned"),
    ],
  },
  {
    version: '2.3.2',
    date: '2026-06-10',
    title: message("changelog.2.3.2.title"),
    changes: [
      message("changelog.2.3.2.addedAStyledUniverseExplorationProgressBarNext"),
    ],
  },
  {
    version: '2.3.1',
    date: '2026-06-10',
    title: message("changelog.2.3.1.title"),
    changes: [
      message("changelog.2.3.1.addedASubtleCatchUpOverlaySoResumed"),
    ],
  },
  {
    version: '2.3.0',
    date: '2026-06-10',
    title: message("changelog.2.3.0.title"),
    changes: [
      message("changelog.2.3.0.restoredAndroidPwaIdleProgressBySavingThe"),
      message("changelog.2.3.0.keptCatchUpBatchedSoLongIdleSessions"),
      message("changelog.2.3.0.fixedLateCombatDisplayBehaviorIncludingStableBattle"),
      message("changelog.2.3.0.improvedMobilePlayPolishAroundSaveFeedbackDrone"),
    ],
  },
  {
    version: '2.2.0',
    date: '2026-06-08',
    title: message("changelog.2.2.0.title"),
    changes: [
      message("changelog.2.2.0.matchedMoreOriginalGameBehaviorForAutotourneyResults"),
    ],
  },
  {
    version: '2.1.0',
    date: '2026-06-08',
    title: message("changelog.2.1.0.title"),
    changes: [
      message("changelog.2.1.0.addedATopMenuChangelogButtonAndBackfilled"),
    ],
  },
  {
    version: '2.0.0',
    date: '2026-06-08',
    title: message("changelog.2.0.0.title"),
    changes: [
      message("changelog.2.0.0.hardenedMobilePlayWithSaferSavesFullscreenPwa"),
      message("changelog.2.0.0.restoredOriginalEconomyInvestmentTournamentSwarmDisassemblySpace"),
      message("changelog.2.0.0.improvedBusinessGraphPlacementGraphAxesAndTrend"),
    ],
  },
  {
    version: '1.4.0',
    date: '2026-05-26',
    title: message("changelog.1.4.0.title"),
    changes: [
      message("changelog.1.4.0.addedPwaInstallSupportHoldRepeatControlsAndroid"),
      message("changelog.1.4.0.updatedTheAppHeaderForTheInstallableMobile"),
    ],
  },
  {
    version: '1.3.0',
    date: '2026-05-25',
    title: message("changelog.1.3.0.title"),
    changes: [
      message("changelog.1.3.0.implementedOriginalStyleProbeCombatBattleReportsTournament"),
      message("changelog.1.3.0.matchedOriginalProbeMaxTrustAndInvestmentBehavior"),
      message("changelog.1.3.0.fixedViteAuditIssuesAndUpdatedProjectDocumentation"),
    ],
  },
  {
    version: '1.2.0',
    date: '2026-05-25',
    title: message("changelog.1.2.0.title"),
    changes: [
      message("changelog.1.2.0.reworkedHumanDroneAndSpacePhaseLayoutsWith"),
      message("changelog.1.2.0.alignedCreativityStrategicModelingStage3PanelsCombat"),
      message("changelog.1.2.0.fixedInvestmentProfitabilityHiddenProjectsDeadSaveFields"),
    ],
  },
  {
    version: '1.1.0',
    date: '2026-05-24',
    title: message("changelog.1.1.0.title"),
    changes: [
      message("changelog.1.1.0.rePortedTheMainGameLoopAndProjects"),
      message("changelog.1.1.0.addedDevSavesADevStageJumpMenu"),
    ],
  },
  {
    version: '1.0.0',
    date: '2026-05-24',
    title: message("changelog.1.0.0.title"),
    changes: [
      message("changelog.1.0.0.establishedTheReskinnedPaperclipsAppWithPhase2"),
    ],
  },
];
