import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import Diversity3OutlinedIcon from "@mui/icons-material/Diversity3Outlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid2,
  Stack,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { PageSeo } from "../components/common/PageSeo.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const PILLARS = [
  {
    icon: <AutoStoriesOutlinedIcon color="primary" fontSize="large" />,
    title: "Reuse Books Already Owned Nearby",
    desc: "Thousands of great books sit unread on home shelves while nearby readers buy the exact same titles new. BookMate turns neighborhood shelves into a shared local library.",
  },
  {
    icon: <LockOutlinedIcon color="primary" fontSize="large" />,
    title: "Privacy by Design",
    desc: "We show approximate distance in kilometers and Same PIN / City badges—never your home street address. Your WhatsApp contact is only revealed when a request needs coordination.",
  },
  {
    icon: <SwapHorizIcon color="primary" fontSize="large" />,
    title: "Fair, Concurrency-Safe Reservations",
    desc: "Behind the scenes, atomic MongoDB transactions ensure only one person can reserve a physical book copy at a time, automatically closing competing pending requests.",
  },
  {
    icon: <Diversity3OutlinedIcon color="primary" fontSize="large" />,
    title: "Seamless Reader Communication",
    desc: "From request notes and instant in-app + email notifications to 1-click WhatsApp chat, coordinating a safe meetup in your city takes seconds.",
  },
];

export default function AboutUsPage() {
  const { isAuthenticated } = useAuth();

  return (
    <Stack spacing={5}>
      <PageSeo
        title="About Us"
        description="Learn how BookMate turns neighborhood shelves into a safe, privacy-first local library for borrowing and exchanging books."
        canonicalPath="/about"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'AboutPage',
          name: 'About BookMate',
          description:
            'BookMate connects nearby readers to discover, borrow, and exchange books safely without exposing private addresses.',
        }}
      />
      <Box
        sx={{
          bgcolor: "surface.heroBg",
          color: "white",
          borderRadius: 4,
          p: { xs: 3.5, md: 6 },
          textAlign: "center",
        }}
      >
        <Typography variant="h3" component="h1" gutterBottom>
          About BookMate
        </Typography>
        <Typography
          variant="h6"
          sx={{ opacity: 0.92, maxWidth: 700, mx: "auto", fontWeight: 400 }}
        >
          “Discover, borrow and exchange books with people near you.”
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 3, md: 4 } }}>
          <Typography variant="h5" gutterBottom>
            Why We Built BookMate
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            paragraph
            sx={{ lineHeight: 1.75 }}
          >
            Readers, students, and book lovers often spend money buying books
            they may read only once, while people nearby already own those same
            books and no longer use them. Online bookstores focus on selling
            books rather than helping people share them locally.
          </Typography>
          <Typography
            variant="body1"
            color="text.secondary"
            sx={{ lineHeight: 1.75 }}
          >
            BookMate solves this problem by connecting readers with people
            nearby who are willing to lend or exchange books. Users can discover
            available books within a default 10 km range, send borrowing or
            exchange requests, and manage the entire process from requesting a
            book to returning it. Every user can act as both a Book Owner and a
            Book Seeker using a single account.
          </Typography>
        </CardContent>
      </Card>

      <Box>
        <Typography variant="h5" gutterBottom sx={{ mb: 2 }}>
          What Powers the Platform
        </Typography>
        <Grid2 container spacing={3}>
          {PILLARS.map((item) => (
            <Grid2 key={item.title} size={{ xs: 12, sm: 6 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent sx={{ p: 3 }}>
                  {item.icon}
                  <Typography variant="h6" sx={{ mt: 1.5 }} gutterBottom>
                    {item.title}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ lineHeight: 1.65 }}
                  >
                    {item.desc}
                  </Typography>
                </CardContent>
              </Card>
            </Grid2>
          ))}
        </Grid2>
      </Box>

      <Card
        sx={{ bgcolor: "surface.accent", borderColor: "surface.accentBorder" }}
      >
        <CardContent sx={{ p: { xs: 3, md: 4 }, textAlign: "center" }}>
          <Typography variant="h5" gutterBottom>
            Join Your Neighborhood Reading Circle
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            Explore books already shared near your PIN code, see the visual
            walkthrough, or reach out to our team.
          </Typography>
          <Stack
            direction="row"
            spacing={2}
            justifyContent="center"
            flexWrap="wrap"
            useFlexGap
          >
            <Button
              variant="contained"
              color="primary"
              component={RouterLink}
              to="/how-it-works"
            >
              How It Works
            </Button>
            <Button
              variant="outlined"
              color="primary"
              component={RouterLink}
              to="/explore"
            >
              Explore Books
            </Button>
            <Button
              variant="contained"
              color="secondary"
              component={RouterLink}
              to={isAuthenticated ? "/dashboard" : "/register"}
            >
              {isAuthenticated ? "Go to Dashboard" : "Create Free Account"}
            </Button>
            <Button
              variant="text"
              color="primary"
              component={RouterLink}
              to="/contact"
            >
              Contact Us
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
