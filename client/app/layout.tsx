// Defines the root Next.js HTML shell, global CSS imports, and app metadata.
// Wraps every route in Redux and PersistGate providers for shared client state.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import Providers from "./providers";
import "../src/index.css";
import "../src/App.css";
import "../src/components/comments/comments.css";
import "../src/components/googleSignInButton/googleSignInButton.css";
import "../src/components/inputContainer/fileInput.css";
import "../src/components/inputContainer/inputContainer.css";
import "../src/components/navBar/navBar.css";
import "../src/components/peopleList/peopleList.css";
import "../src/components/post/post.css";
import "../src/components/postsGrid/postsgrid.css";
import "../src/components/recommendations/recommendations.css";
import "../src/components/safetyActions/safetyActions.css";
import "../src/components/themeSwitch/themeSwitch.css";
import "../src/components/translationControl/translationControl.css";
import "../src/components/uploadPost/uploadPost.css";
import "../src/components/locationPicker/locationPicker.css";
import "../src/legacyPages/HomePage/homepage.css";
import "../src/legacyPages/explorePage/explorePage.css";
import "../src/legacyPages/editProfilePage/editProfilePage.css";
import "../src/legacyPages/followersPage/followersPage.css";
import "../src/legacyPages/gatheringPlannerPage/gatheringPlannerPage.css";
import "../src/legacyPages/loginPage/loginPage.css";
import "../src/legacyPages/messagesPage/messagesPage.css";
import "../src/legacyPages/moderationPage/moderationPage.css";
import "../src/legacyPages/notificationsPage/notificationsPage.css";
import "../src/legacyPages/postPage/postPage.css";
import "../src/legacyPages/profilePage/profilePage.css";
import "../src/legacyPages/registerPage/registerPage.css";

export const metadata: Metadata = {
  title: "GATHR — Share moments and stay connected",
  description: "Share moments and connect with people on GATHR.",
  manifest: "/manifest.json",
  openGraph: {
    title: "GATHR — Share moments and stay connected",
    description: "Share moments and connect with people on GATHR.",
    type: "website",
  },
  twitter: { card: "summary" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css"
          integrity="sha512-iecdLmaskl7CVkqkXNQ/ZH/XLlvWZOJyj7Yy7tcenmpD1ypASozpmT/E0iPtmFIB46ZmdtAc9eNBvH0H/ZpiBw=="
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
