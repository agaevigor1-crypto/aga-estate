from unittest import TestCase, main
from unittest.mock import patch
import mortgage_monitor as monitor


class MonitorTests(TestCase):
    @patch.object(monitor, "sources", return_value=["https://www.ofb.uz/test"])
    def test_history(self, sources):
        page = "<nav>4%</nav><main>" + "housing " * 30 + "20% for 15 years</main>"
        initial, changes = monitor.scan(lambda url: page, {})
        self.assertEqual(len(changes), 1)
        self.assertEqual(monitor.scan(lambda url: page.replace("4%", "8%"), initial)[1], [])
        self.assertTrue(monitor.scan(lambda url: page.replace("15 years", "10 years"), initial)[1])
        changed, notice = monitor.scan(lambda url: page.replace("20%", "18%"), initial)
        self.assertIn("20% → 18%", notice[0])
        failed, notice = monitor.scan(lambda url: "", changed)
        self.assertIn("Недоступен", notice[0])
        self.assertEqual(next(iter(failed.values()))["rates"], ["18%"])
        self.assertTrue(monitor.scan(lambda url: page, failed)[1])


if __name__ == "__main__":
    main()
