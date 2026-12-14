// @rijal/ui: shared iOS-style UI kit for both PWAs (D34). Importing it once loads the fonts and tokens.
import './fonts.css';
import './tokens.css';

export { Button, IconButton, type ButtonProps, type ButtonVariant } from './Button';
export { ListGroup, ListRow, FieldRow, BlockRow, type ListRowProps } from './List';
export { NavBar, BackButton } from './NavBar';
export { Sheet, SheetAction, useSheetClose, type SheetProps } from './Sheet';
export { PickerList, SearchField, foldSearch, matchesQuery, type PickerItem } from './PickerList';
export { PickerField, type PickerLabels } from './PickerField';
export { CountryPicker } from './CountryPicker';
export { COUNTRIES, CountryFlag, countryName, hasFlag } from './countries';
export { AgePicker } from './AgePicker';
export {
  SegmentedControl,
  LanguageControl,
  LANGUAGE_NAMES,
  LANGUAGE_BADGES,
  type Segment,
} from './SegmentedControl';
export { TimePicker, TimeWheel } from './TimePicker';
export { TimeZonePicker, timeZoneLabel } from './TimeZonePicker';
export {
  Wizard,
  BigField,
  ChoiceCards,
  type Choice,
  type WizardDirection,
  type WizardNext,
} from './Wizard';
export {
  ArtBlocks,
  ArtCards,
  ArtChecklist,
  ArtGlobe,
  ArtLanterns,
  ArtMap,
  ArtMosqueCity,
  ArtMosqueType,
  ArtNameTag,
  ArtPin,
  ArtSunrise,
  ArtTrophy,
  ArtWelcome,
} from './art';
export { CoachMarks, markTourSeen, tourSeen, type CoachLabels, type CoachStep } from './CoachMarks';
export { CONTACT_LINKS, ContactLinks, Faq, TextBlock, type FaqItem } from './Info';
export {
  InstallCard,
  captureInstallPrompt,
  isIOSDevice,
  isStandaloneApp,
  useInstallMode,
  type InstallLabels,
} from './Install';
export { CameraHelp, askCameraAgain, type CameraAsk, type CameraHelpLabels } from './CameraHelp';
