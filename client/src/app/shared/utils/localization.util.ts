const components: Record<string, string> = {
  Assignment: $localize`Assignment`,
  Book: $localize`Book`,
  Choice: $localize`Choice`,
  'File submissions': $localize`File submissions`,
  Forum: $localize`Forum`,
  Glossary: $localize`Glossary`,
  'Grader report': $localize`Grader report`,
  H5P: $localize`H5P`,
  'H5P Package': $localize`H5P Package`,
  Page: $localize`Page`,
  Quiz: $localize`Quiz`,
  System: $localize`System`,
  'User report': $localize`User report`,
  'User tours': $localize`User tours`,
};

function localizeComponent(component: string): string {
  return components[component] || component;
}
