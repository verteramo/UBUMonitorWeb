const components: Record<string, string> = {
  Assignment: $localize`:@@component.assignment:Assignment`,
  Book: $localize`:@@component.book:Book`,
  Choice: $localize`:@@component.choice:Choice`,
  'File submissions': $localize`:@@component.file_submissions:File submissions`,
  Forum: $localize`:@@component.forum:Forum`,
  Glossary: $localize`:@@component.glossary:Glossary`,
  'Grader report': $localize`:@@component.grader_report:Grader report`,
  H5P: $localize`:@@component.h5p:H5P`,
  'H5P Package': $localize`:@@component.h5p_package:H5P Package`,
  Page: $localize`:@@component.page:Page`,
  Quiz: $localize`:@@component.quiz:Quiz`,
  System: $localize`:@@component.system:System`,
  'User report': $localize`:@@component.user_report:User report`,
  'User tours': $localize`:@@component.user_tours:User tours`,
};

function localizeComponent(component: string): string {
  return components[component] || component;
}
