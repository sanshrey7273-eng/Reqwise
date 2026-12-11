export interface SampleProjectRequest {
  id: string;
  label: string;
  category: string;
  projectTitle: string;
  request: string;
}

export const SAMPLE_PROJECT_REQUESTS: SampleProjectRequest[] = [
  {
    id: "vague-website",
    label: "Vague website request",
    category: "Ambiguous",
    projectTitle: "Business Website Redesign",
    request:
      "Hi, we need a modern and clean website for our consulting company. It should be user-friendly and look professional. We need it done quickly.",
  },
  {
    id: "ecommerce-store",
    label: "E-commerce website",
    category: "E-commerce",
    projectTitle: "Artisan Coffee Online Store",
    request:
      "Build an online store for our specialty coffee roastery with a product catalog, roast filter, shopping cart, customer accounts, and Stripe checkout. Needs to feel sleek and launch next month.",
  },
  {
    id: "portfolio-website",
    label: "Portfolio website",
    category: "Detailed",
    projectTitle: "Personal Portfolio Website",
    request:
      "Build a five-page portfolio website with Home, About, Projects, Contact and Resume pages. I will provide all content and images. Deliver it by 20 December.",
  },
  {
    id: "mobile-app",
    label: "Mobile application",
    category: "Mobile App",
    projectTitle: "Appointment Booking Mobile App",
    request:
      "Build a simple mobile app for booking appointments. It should be fast and easy to use.",
  },
  {
    id: "detailed-spec",
    label: "Detailed project specification",
    category: "Specification",
    projectTitle: "Clinic Patient Booking Portal",
    request:
      "Develop a web portal for City Dental Clinic with Home, Services, Appointment Booking, and Patient Login pages. Patients must be able to pick a dentist, select an available time slot, and receive email confirmation. The clinic manager will supply all text, doctor bios, and photos. Target launch is 15 March 2027. Done when end-to-end booking and email confirmation pass UAT.",
  },
  {
    id: "explicit-exclusions",
    label: "Request with explicit exclusions",
    category: "Exclusions",
    projectTitle: "Clothing Business Website",
    request:
      "Build a modern website for my clothing business with login. No payment gateway. Need it ASAP.",
  },
];
