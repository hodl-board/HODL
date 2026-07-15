import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from "react-email";

interface WelcomeEmailProps {
  name?: string | null;
  dashboardUrl: string;
}

export function WelcomeEmail({ name, dashboardUrl }: WelcomeEmailProps) {
  const greeting = name?.trim() ? `Hi ${name.trim()},` : "Welcome,";

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>Your HODL portfolio workspace is ready.</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Text style={styles.brand}>HODL</Text>
          <Heading style={styles.heading}>
            Your portfolio workspace is ready
          </Heading>
          <Text style={styles.text}>{greeting}</Text>
          <Text style={styles.text}>
            Thanks for joining HODL. You can now connect your read-only broker
            accounts and view your investments in one place.
          </Text>
          <Button href={dashboardUrl} style={styles.button}>
            Open your dashboard
          </Button>
          <Hr style={styles.divider} />
          <Text style={styles.footer}>
            For your security, HODL never asks for trading or withdrawal
            permissions.
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

const styles = {
  body: {
    backgroundColor: "#f5f5f0",
    color: "#171717",
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    margin: 0,
    padding: "32px 12px",
  },
  container: {
    backgroundColor: "#ffffff",
    border: "1px solid #e5e5df",
    borderRadius: "16px",
    margin: "0 auto",
    maxWidth: "560px",
    padding: "40px",
  },
  brand: {
    color: "#5b6f47",
    fontSize: "14px",
    fontWeight: "700",
    letterSpacing: "0.16em",
    margin: "0 0 24px",
  },
  heading: {
    color: "#171717",
    fontSize: "28px",
    lineHeight: "1.25",
    margin: "0 0 24px",
  },
  text: {
    color: "#454545",
    fontSize: "16px",
    lineHeight: "1.65",
    margin: "0 0 16px",
  },
  button: {
    backgroundColor: "#5b6f47",
    borderRadius: "10px",
    color: "#ffffff",
    display: "inline-block",
    fontSize: "15px",
    fontWeight: "600",
    margin: "12px 0 24px",
    padding: "12px 20px",
    textDecoration: "none",
  },
  divider: {
    borderColor: "#e5e5df",
    margin: "8px 0 20px",
  },
  footer: {
    color: "#737373",
    fontSize: "13px",
    lineHeight: "1.5",
    margin: 0,
  },
} as const;
