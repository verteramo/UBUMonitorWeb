const components: Record<string, string> = {
  Assignment: $localize`:@@shared.assignment:Assignment`,
  Book: $localize`:@@shared.book:Book`,
  Choice: $localize`:@@shared.choice:Choice`,
  'File submissions': $localize`:@@shared.fileSubmissions:File submissions`,
  Forum: $localize`:@@shared.forum:Forum`,
  Glossary: $localize`:@@shared.glossary:Glossary`,
  'Grader report': $localize`:@@shared.graderReport:Grader report`,
  H5P: $localize`:@@shared.h5p:H5P`,
  'H5P Package': $localize`:@@shared.h5pPackage:H5P Package`,
  Page: $localize`:@@shared.page:Page`,
  Quiz: $localize`:@@shared.quiz:Quiz`,
  System: $localize`:@@common.system:System`,
  'User report': $localize`:@@shared.userReport:User report`,
  'User tours': $localize`:@@shared.userTours:User tours`,
};

function localizeComponent(component: string): string {
  return components[component] || component;
}
